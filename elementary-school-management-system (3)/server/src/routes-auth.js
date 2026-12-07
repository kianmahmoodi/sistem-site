import { q } from "./db.js";
import {
  ALL_PERMISSIONS, ROLE_LABELS, audit, can, createSession, requireAuth, sessionCookie,
  clearCookie, verifyPassword, hashPassword,
} from "./auth.js";

const rows = (result) => (Array.isArray(result) ? result : result?.rows || []);
const n = (value) => Number(value || 0);
const today = () => new Date().toISOString().slice(0, 10);

async function notify(schoolId, userIds, { title, body = "", kind = "info", link = "" }) {
  const targets = [...new Set(userIds.filter(Boolean))];
  if (!targets.length) return;
  const existing = await q(
    "SELECT user_id FROM notifications WHERE title = $1 AND created_at::date = CURRENT_DATE AND user_id = ANY($2::int[])",
    [title, targets],
  );
  const already = new Set(rows(existing).map((r) => r.user_id));
  for (const userId of targets) {
    if (already.has(userId)) continue;
    await q(
      "INSERT INTO notifications (school_id, user_id, title, body, kind, link) VALUES ($1,$2,$3,$4,$5,$6)",
      [schoolId, userId, title, body, kind, link],
    );
  }
}

async function parentUserIds(studentIds) {
  if (!studentIds.length) return [];
  const result = await q("SELECT parent_user_id FROM student_parents WHERE student_id = ANY($1::int[])", [studentIds]);
  return rows(result).map((r) => r.parent_user_id);
}

async function studentUserIds(studentIds) {
  if (!studentIds.length) return [];
  const result = await q("SELECT user_id FROM students WHERE id = ANY($1::int[]) AND user_id IS NOT NULL", [studentIds]);
  return rows(result).map((r) => r.user_id);
}

/* ------------------------------------------------------------------- auth */

export function authRoutes(app) {
  app.post("/api/auth/login", async (req, res, next) => {
    try {
      const username = String(req.body?.username || "").trim();
      const password = String(req.body?.password || "");
      if (!username || !password) return res.status(400).json({ error: "نام کاربری و رمز عبور را وارد کنید." });
      const result = await q(
        `SELECT u.*, s.name AS school_name, s.is_active AS school_active
           FROM users u LEFT JOIN schools s ON s.id = u.school_id WHERE u.username = $1`,
        [username],
      );
      const user = result.rows[0];
      if (!user || !verifyPassword(password, user.password_hash))
        return res.status(401).json({ error: "نام کاربری یا رمز عبور اشتباه است." });
      if (!user.is_active) return res.status(403).json({ error: "حساب کاربری غیرفعال است." });
      if (user.school_id && user.school_active === false)
        return res.status(403).json({ error: "دسترسی این مدرسه توسط مدیر سامانه تعلیق شده است." });
      const { token, expires } = await createSession(user.id);
      res.setHeader("Set-Cookie", sessionCookie(token, expires));
      await q("INSERT INTO audit_logs (school_id, user_id, action, entity) VALUES ($1,$2,'login','sessions')", [
        user.school_id, user.id,
      ]);
      res.json({
        user: {
          id: user.id, school_id: user.school_id, full_name: user.full_name, username: user.username,
          role: user.role, phone: user.phone, email: user.email, school_name: user.school_name || "",
        },
      });
    } catch (error) { next(error); }
  });

  app.post("/api/auth/logout", requireAuth, async (req, res, next) => {
    try {
      const cookie = req.headers.cookie || "";
      const match = cookie.match(/ss_session=([^;]+)/);
      if (match) await q("DELETE FROM sessions WHERE token = $1", [match[1]]);
      res.setHeader("Set-Cookie", clearCookie());
      res.json({ ok: true });
    } catch (error) { next(error); }
  });

  app.get("/api/auth/me", requireAuth, async (req, res, next) => {
    try {
      const school = req.user.school_id
        ? (await q("SELECT * FROM schools WHERE id = $1", [req.user.school_id])).rows[0]
        : null;
      const allowed = ALL_PERMISSIONS.filter((p) => can(req, p));
      res.json({ user: req.user, roleLabel: ROLE_LABELS[req.user.role] || req.user.role, permissions: allowed, school });
    } catch (error) { next(error); }
  });

  app.post("/api/auth/password", requireAuth, async (req, res, next) => {
    try {
      const { current, next: nextPassword } = req.body || {};
      const user = (await q("SELECT password_hash FROM users WHERE id = $1", [req.user.id])).rows[0];
      if (!user || !verifyPassword(current || "", user.password_hash))
        return res.status(400).json({ error: "رمز عبور فعلی درست نیست." });
      if (String(nextPassword || "").length < 6)
        return res.status(400).json({ error: "رمز جدید باید حداقل ۶ نویسه باشد." });
      await q("UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2", [
        hashPassword(nextPassword), req.user.id,
      ]);
      await audit(req, "change_password", "users", req.user.id);
      res.json({ ok: true });
    } catch (error) { next(error); }
  });
}

/* --------------------------------------------------------------- bootstrap */

export function bootstrapRoutes(app) {
  app.get("/api/bootstrap", requireAuth, async (req, res, next) => {
    try {
      const schoolId = req.user.school_id;
      const allowed = ALL_PERMISSIONS.filter((p) => can(req, p));
      const payload = {
        user: req.user,
        roleLabel: ROLE_LABELS[req.user.role] || req.user.role,
        permissions: allowed,
        school: null,
        academicYears: [],
        gradeLevels: [],
        classes: [],
        subjects: [],
        teachers: [],
        students: [],
        children: [],
        schools: [],
        plans: [],
        subscription: null,
        unread: 0,
      };

      if (schoolId) {
        payload.school = (await q("SELECT * FROM schools WHERE id = $1", [schoolId])).rows[0] || null;
        payload.academicYears = rows(await q("SELECT * FROM academic_years WHERE school_id = $1 ORDER BY id DESC", [schoolId]));
        payload.gradeLevels = rows(await q("SELECT * FROM grade_levels WHERE school_id = $1 ORDER BY level", [schoolId]));
        payload.classes = rows(await q("SELECT * FROM class_rooms WHERE school_id = $1 ORDER BY title", [schoolId]));
        payload.subjects = rows(await q("SELECT * FROM subjects WHERE school_id = $1 ORDER BY title", [schoolId]));
        payload.teachers = rows(await q("SELECT id, full_name, specialization FROM teachers WHERE school_id = $1 ORDER BY full_name", [schoolId]));
        payload.subscription = (await q(
          `SELECT sub.*, p.name AS plan_name FROM subscriptions sub LEFT JOIN subscription_plans p ON p.id = sub.plan_id
            WHERE sub.school_id = $1 ORDER BY sub.id DESC LIMIT 1`,
          [schoolId],
        )).rows[0] || null;
      }

      if (["principal", "vice_principal", "finance", "counselor"].includes(req.user.role)) {
        payload.students = rows(await q(
          "SELECT id, full_name, class_id, student_no FROM students WHERE school_id = $1 AND status <> 'archived' ORDER BY full_name",
          [schoolId],
        ));
      }
      if (req.user.role === "student") {
        payload.students = rows(await q(
          "SELECT id, full_name, class_id, student_no FROM students WHERE user_id = $1", [req.user.id],
        ));
      }
      if (req.user.role === "parent") {
        payload.children = rows(await q(
          `SELECT s.id, s.full_name, s.class_id, c.title AS class_title
             FROM students s JOIN student_parents sp ON sp.student_id = s.id
             LEFT JOIN class_rooms c ON c.id = s.class_id
            WHERE sp.parent_user_id = $1 ORDER BY s.full_name`,
          [req.user.id],
        ));
      }
      if (req.user.role === "super_admin") {
        payload.schools = rows(await q("SELECT * FROM schools ORDER BY id"));
        payload.plans = rows(await q("SELECT * FROM subscription_plans ORDER BY price_toman"));
      }
      payload.unread = n((await q("SELECT COUNT(*)::int AS c FROM notifications WHERE user_id = $1 AND is_read = false", [req.user.id])).rows[0]?.c);
      res.json(payload);
    } catch (error) { next(error); }
  });

  app.get("/api/notifications", requireAuth, async (req, res, next) => {
    try {
      const list = rows(await q(
        "SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50", [req.user.id],
      ));
      const unread = n((await q("SELECT COUNT(*)::int AS c FROM notifications WHERE user_id = $1 AND is_read = false", [req.user.id])).rows[0]?.c);
      res.json({ items: list, unread });
    } catch (error) { next(error); }
  });

  app.post("/api/notifications/:id/read", requireAuth, async (req, res, next) => {
    try {
      await q("UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2", [Number(req.params.id), req.user.id]);
      res.json({ ok: true });
    } catch (error) { next(error); }
  });

  app.post("/api/notifications/read-all", requireAuth, async (req, res, next) => {
    try {
      await q("UPDATE notifications SET is_read = true WHERE user_id = $1", [req.user.id]);
      res.json({ ok: true });
    } catch (error) { next(error); }
  });

  app.get("/api/messages", requireAuth, async (req, res, next) => {
    try {
      const inbox = rows(await q(
        `SELECT m.*, u.full_name AS sender_name FROM messages m JOIN users u ON u.id = m.sender_id
          WHERE m.receiver_id = $1 ORDER BY m.created_at DESC LIMIT 60`,
        [req.user.id],
      ));
      const sent = rows(await q(
        `SELECT m.*, u.full_name AS receiver_name FROM messages m JOIN users u ON u.id = m.receiver_id
          WHERE m.sender_id = $1 ORDER BY m.created_at DESC LIMIT 60`,
        [req.user.id],
      ));
      res.json({ inbox, sent });
    } catch (error) { next(error); }
  });

  app.post("/api/messages", requireAuth, async (req, res, next) => {
    try {
      const { receiver_id, subject, body } = req.body || {};
      if (!receiver_id || !String(body || "").trim())
        return res.status(400).json({ error: "گیرنده و متن پیام الزامی است." });
      const receiver = (await q("SELECT id, school_id, full_name FROM users WHERE id = $1 AND is_active = true", [Number(receiver_id)])).rows[0];
      if (!receiver) return res.status(404).json({ error: "گیرنده یافت نشد." });
      if (req.user.role !== "super_admin" && receiver.school_id !== req.user.school_id)
        return res.status(403).json({ error: "ارسال پیام به کاربر مدرسه دیگر مجاز نیست." });
      const result = await q(
        "INSERT INTO messages (school_id, sender_id, receiver_id, subject, body) VALUES ($1,$2,$3,$4,$5) RETURNING *",
        [req.user.school_id, req.user.id, receiver.id, subject || "", String(body).trim()],
      );
      await q("INSERT INTO notifications (school_id, user_id, title, body, kind, link) VALUES ($1,$2,$3,$4,'message','/app/messages')", [
        req.user.school_id, receiver.id, `پیام جدید از ${req.user.full_name}`, subject || "پیام",
      ]);
      await audit(req, "message", "messages", result.rows[0].id);
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  app.post("/api/messages/:id/read", requireAuth, async (req, res, next) => {
    try {
      await q("UPDATE messages SET is_read = true WHERE id = $1 AND receiver_id = $2", [Number(req.params.id), req.user.id]);
      res.json({ ok: true });
    } catch (error) { next(error); }
  });

  app.get("/api/contacts", requireAuth, async (req, res, next) => {
    try {
      const list = rows(await q(
        `SELECT id, full_name, role FROM users
          WHERE is_active = true AND id <> $1 AND ($2::int IS NULL OR school_id = $2)
          ORDER BY full_name`,
        [req.user.id, req.user.school_id],
      ));
      res.json({ items: list });
    } catch (error) { next(error); }
  });
}

/* ------------------------------------------------------------------- meta */

export function metaRoutes(app) {
  app.get("/api/meta", requireAuth, async (req, res, next) => {
    try {
      const schoolId = req.user.school_id;
      const [years, levels, classes, subjects, teachers, plans] = await Promise.all([
        schoolId ? q("SELECT * FROM academic_years WHERE school_id = $1 ORDER BY id DESC", [schoolId]) : { rows: [] },
        schoolId ? q("SELECT * FROM grade_levels WHERE school_id = $1 ORDER BY level", [schoolId]) : { rows: [] },
        schoolId ? q("SELECT * FROM class_rooms WHERE school_id = $1 ORDER BY title", [schoolId]) : { rows: [] },
        schoolId ? q("SELECT * FROM subjects WHERE school_id = $1 ORDER BY title", [schoolId]) : { rows: [] },
        schoolId ? q("SELECT id, full_name, specialization FROM teachers WHERE school_id = $1 ORDER BY full_name", [schoolId]) : { rows: [] },
        req.user.role === "super_admin" ? q("SELECT * FROM subscription_plans ORDER BY price_toman") : { rows: [] },
      ]);
      res.json({
        academicYears: years.rows, gradeLevels: levels.rows, classes: classes.rows,
        subjects: subjects.rows, teachers: teachers.rows, plans: plans.rows,
      });
    } catch (error) { next(error); }
  });
}
