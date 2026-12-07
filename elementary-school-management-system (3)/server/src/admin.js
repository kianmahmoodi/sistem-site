import { q } from "./db.js";
import { hashPassword, audit } from "./auth.js";
import { rowsOf } from "./notify.js";

export function adminRoutes(app) {
  app.use("/api/admin", (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "برای ادامه وارد شوید." });
    if (req.user.role !== "super_admin") return res.status(403).json({ error: "دسترسی مخصوص مدیر سامانه است." });
    next();
  });

  app.get("/api/admin/schools", async (req, res, next) => {
    try {
      const items = rowsOf(
        await q(
          `SELECT s.*,
                  (SELECT COUNT(*) FROM students st WHERE st.school_id = s.id AND st.status <> 'archived')::int AS students,
                  (SELECT COUNT(*) FROM teachers t WHERE t.school_id = s.id)::int AS teachers,
                  (SELECT COALESCE(SUM(p.amount_toman),0) FROM payments p WHERE p.school_id = s.id AND p.status = 'verified')::bigint AS revenue,
                  (SELECT pl.name FROM subscriptions sub JOIN subscription_plans pl ON pl.id = sub.plan_id
                    WHERE sub.school_id = s.id ORDER BY sub.id DESC LIMIT 1) AS plan_name,
                  (SELECT sub.ends_at FROM subscriptions sub WHERE sub.school_id = s.id ORDER BY sub.id DESC LIMIT 1) AS subscription_ends
             FROM schools s ORDER BY s.id`,
        ),
      );
      res.json({ items });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/admin/schools", async (req, res, next) => {
    try {
      const body = req.body || {};
      if (!body.name || !body.code) return res.status(400).json({ error: "نام و کد مدرسه الزامی است." });
      const duplicate = await q("SELECT 1 FROM schools WHERE code = $1", [body.code]);
      if (duplicate.rowCount) return res.status(409).json({ error: "این کد مدرسه قبلاً ثبت شده است." });
      if (body.admin_username) {
        const dup = await q("SELECT 1 FROM users WHERE username = $1", [body.admin_username]);
        if (dup.rowCount) return res.status(409).json({ error: "این نام کاربری قبلاً ثبت شده است." });
        if (String(body.admin_password || "").length < 6)
          return res.status(400).json({ error: "رمز مدیر مدرسه باید حداقل ۶ نویسه باشد." });
      }

      const school = (
        await q(
          `INSERT INTO schools (name, code, city, address, phone, is_active)
           VALUES ($1,$2,$3,$4,$5,true) RETURNING *`,
          [body.name, body.code, body.city || "", body.address || "", body.phone || ""],
        )
      ).rows[0];

      if (body.admin_username) {
        await q(
          `INSERT INTO users (school_id, full_name, username, password_hash, role)
           VALUES ($1,$2,$3,$4,'principal')`,
          [school.id, body.admin_name || "مدیر مدرسه", body.admin_username, hashPassword(body.admin_password)],
        );
      }
      if (body.plan_id) {
        await q(
          `INSERT INTO subscriptions (school_id, plan_id, starts_at, ends_at, status)
           VALUES ($1,$2, CURRENT_DATE, CURRENT_DATE + INTERVAL '1 year', 'active')`,
          [school.id, Number(body.plan_id)],
        );
      }
      await audit(req, "create", "schools", school.id);
      res.status(201).json(school);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/admin/schools/:id", async (req, res, next) => {
    try {
      const fields = ["name", "code", "city", "address", "phone", "is_active", "features", "logo_url"];
      const columns = [];
      const values = [];
      for (const field of fields) {
        if (req.body?.[field] === undefined) continue;
        columns.push(field);
        values.push(field === "is_active" ? Boolean(req.body[field]) : req.body[field]);
      }
      if (!columns.length) return res.status(400).json({ error: "تغییری ارسال نشده است." });
      const result = await q(
        `UPDATE schools SET ${columns.map((c, i) => `${c} = $${i + 1}`).join(", ")}, updated_at = now()
         WHERE id = $${columns.length + 1} RETURNING *`,
        [...values, Number(req.params.id)],
      );
      if (!result.rows[0]) return res.status(404).json({ error: "مدرسه یافت نشد." });
      await audit(req, "update", "schools", Number(req.params.id));
      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/admin/plans", async (req, res, next) => {
    try {
      res.json({ items: rowsOf(await q("SELECT * FROM subscription_plans ORDER BY price_toman")) });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/admin/plans", async (req, res, next) => {
    try {
      const body = req.body || {};
      if (!body.name) return res.status(400).json({ error: "نام پلن الزامی است." });
      const result = await q(
        `INSERT INTO subscription_plans (name, price_toman, max_students, max_teachers, max_storage_mb, features)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [
          body.name,
          Number(body.price_toman || 0),
          Number(body.max_students || 100),
          Number(body.max_teachers || 20),
          Number(body.max_storage_mb || 1024),
          JSON.stringify(Array.isArray(body.features) ? body.features : []),
        ],
      );
      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/admin/plans/:id", async (req, res, next) => {
    try {
      const body = req.body || {};
      const result = await q(
        `UPDATE subscription_plans SET
            name = COALESCE($1, name),
            price_toman = COALESCE($2::bigint, price_toman),
            max_students = COALESCE($3::int, max_students),
            max_teachers = COALESCE($4::int, max_teachers),
            is_active = COALESCE($5::boolean, is_active)
          WHERE id = $6 RETURNING *`,
        [
          body.name || null,
          body.price_toman === undefined ? null : Number(body.price_toman),
          body.max_students === undefined ? null : Number(body.max_students),
          body.max_teachers === undefined ? null : Number(body.max_teachers),
          body.is_active === undefined ? null : Boolean(body.is_active),
          Number(req.params.id),
        ],
      );
      if (!result.rows[0]) return res.status(404).json({ error: "پلن یافت نشد." });
      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/admin/subscriptions", async (req, res, next) => {
    try {
      const body = req.body || {};
      if (!body.school_id || !body.plan_id) return res.status(400).json({ error: "مدرسه و پلن الزامی است." });
      const result = await q(
        `INSERT INTO subscriptions (school_id, plan_id, starts_at, ends_at, status)
         VALUES ($1,$2, COALESCE($3::date, CURRENT_DATE), COALESCE($4::date, CURRENT_DATE + INTERVAL '1 year'), 'active')
         RETURNING *`,
        [Number(body.school_id), Number(body.plan_id), body.starts_at || null, body.ends_at || null],
      );
      await audit(req, "create", "subscriptions", result.rows[0].id);
      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/admin/subscriptions", async (req, res, next) => {
    try {
      const items = rowsOf(
        await q(
          `SELECT sub.*, s.name AS school_name, p.name AS plan_name
             FROM subscriptions sub
             LEFT JOIN schools s ON s.id = sub.school_id
             LEFT JOIN subscription_plans p ON p.id = sub.plan_id
            ORDER BY sub.id DESC LIMIT 100`,
        ),
      );
      res.json({ items });
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/admin/subscriptions/:id", async (req, res, next) => {
    try {
      const result = await q(
        `UPDATE subscriptions SET status = COALESCE($1, status), ends_at = COALESCE($2::date, ends_at),
                plan_id = COALESCE($3::int, plan_id) WHERE id = $4 RETURNING *`,
        [req.body?.status || null, req.body?.ends_at || null, req.body?.plan_id || null, Number(req.params.id)],
      );
      if (!result.rows[0]) return res.status(404).json({ error: "اشتراک یافت نشد." });
      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/admin/audit", async (req, res, next) => {
    try {
      const items = rowsOf(
        await q(
          `SELECT a.*, u.full_name, s.name AS school_name FROM audit_logs a
             LEFT JOIN users u ON u.id = a.user_id
             LEFT JOIN schools s ON s.id = a.school_id
            ORDER BY a.id DESC LIMIT 200`,
        ),
      );
      res.json({ items });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/admin/tickets", async (req, res, next) => {
    try {
      const items = rowsOf(
        await q(
          `SELECT t.*, s.name AS school_name FROM support_tickets t
             LEFT JOIN schools s ON s.id = t.school_id ORDER BY t.id DESC LIMIT 200`,
        ),
      );
      res.json({ items });
    } catch (error) {
      next(error);
    }
  });
}
