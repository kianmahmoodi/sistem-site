import { q } from "./db.js";
import { can, hashPassword, audit } from "./auth.js";

const SCHOOL_ROLES = ["principal", "vice_principal", "finance", "counselor"];
const BOOL_FIELDS = new Set(["is_active", "is_published", "is_current", "is_confidential"]);

export const RESOURCES = {
  students: {
    table: "students", permission: "students", scope: "students", archivable: true, order: "full_name",
    search: ["full_name", "national_id", "student_no", "guardian_phone"],
    fields: ["full_name", "national_id", "student_no", "gender", "birth_date", "phone", "address", "photo_url", "class_id", "grade_level_id", "academic_year_id", "enrollment_date", "status", "guardian_phone", "user_id"],
    required: ["full_name"],
  },
  teachers: {
    table: "teachers", permission: "teachers", scope: "school", archivable: true, order: "full_name",
    search: ["full_name", "national_id", "phone", "specialization"],
    fields: ["full_name", "national_id", "phone", "email", "specialization", "qualification", "hire_date", "base_salary_toman", "photo_url", "is_active", "user_id"],
    required: ["full_name"],
  },
  staff: {
    table: "staff", permission: "teachers", scope: "school", order: "full_name",
    search: ["full_name", "position", "phone"],
    fields: ["full_name", "position", "phone", "national_id", "hire_date", "base_salary_toman", "is_active"],
    required: ["full_name"],
  },
  classes: {
    table: "class_rooms", permission: "classes", scope: "classes", order: "title",
    search: ["title", "room"],
    fields: ["title", "grade_level_id", "academic_year_id", "capacity", "homeroom_teacher_id", "room"],
    required: ["title"],
  },
  grade_levels: {
    table: "grade_levels", permission: "classes", scope: "school", order: "level",
    search: ["title"], fields: ["title", "level"], required: ["title"],
  },
  subjects: {
    table: "subjects", permission: "subjects", scope: "school", order: "title",
    search: ["title"], fields: ["title", "grade_level_id", "coefficient", "is_active"], required: ["title"],
  },
  academic_years: {
    table: "academic_years", permission: "academic", scope: "school", order: "-id",
    search: ["title"], fields: ["title", "start_date", "end_date", "is_current"], required: ["title"],
  },
  timetable: {
    table: "timetable", permission: "academic", scope: "class_linked", order: "day_index", teacherScoped: true,
    fields: ["class_id", "subject_id", "teacher_id", "day_index", "period_index", "start_time", "end_time", "room"],
    required: ["class_id", "day_index", "period_index"],
  },
  attendance: {
    table: "attendance", permission: "attendance", scope: "student_linked", order: "-date", teacherScoped: true,
    search: ["note"], fields: ["student_id", "class_id", "date", "period", "status", "note"],
    required: ["student_id", "date", "status"],
  },
  grades: {
    table: "grades", permission: "grades", scope: "student_linked", order: "-created_at", teacherScoped: true,
    fields: ["student_id", "subject_id", "class_id", "academic_year_id", "term", "kind", "score", "max_score", "comment", "teacher_id", "is_published"],
    required: ["student_id", "subject_id", "score"],
  },
  exams: {
    table: "exams", permission: "exams", scope: "class_linked", order: "-exam_date", teacherScoped: true,
    search: ["title"], fields: ["class_id", "subject_id", "teacher_id", "title", "exam_date", "duration_min", "max_score", "is_published"],
    required: ["title", "class_id"],
  },
  exam_questions: {
    table: "exam_questions", permission: "exams", scope: "school", order: "id",
    fields: ["exam_id", "type", "text", "options", "correct_index", "points"], required: ["exam_id", "text"],
  },
  homework: {
    table: "homework", permission: "homework", scope: "class_linked", order: "-due_date", teacherScoped: true,
    search: ["title", "description"],
    fields: ["class_id", "subject_id", "teacher_id", "title", "description", "due_date", "attachment_url"],
    required: ["title", "class_id"],
  },
  tuition_plans: {
    table: "tuition_plans", permission: "finance", scope: "school", order: "-id",
    fields: ["academic_year_id", "grade_level_id", "title", "amount_toman", "installments"],
    required: ["title", "amount_toman"],
  },
  invoices: {
    table: "invoices", permission: "finance", scope: "student_linked", order: "-created_at",
    search: ["title"],
    fields: ["student_id", "academic_year_id", "title", "amount_toman", "discount_toman", "due_date", "status"],
    required: ["student_id", "title", "amount_toman"],
  },
  expenses: {
    table: "expenses", permission: "finance", scope: "school", order: "-expense_date",
    search: ["title", "category"], fields: ["category", "title", "amount_toman", "expense_date"],
    required: ["title", "amount_toman"],
  },
  discipline_records: {
    table: "discipline_records", permission: "discipline", scope: "student_linked", order: "-record_date",
    search: ["title", "description"],
    fields: ["student_id", "type", "title", "description", "record_date"], required: ["student_id", "title"],
  },
  counseling_records: {
    table: "counseling_records", permission: "counseling", scope: "student_linked", order: "-session_date",
    search: ["notes", "summary"],
    fields: ["student_id", "session_date", "notes", "summary", "follow_up", "is_confidential"],
    required: ["student_id", "notes"],
  },
  announcements: {
    table: "announcements", permission: "announcements", scope: "announcements", order: "-created_at",
    search: ["title", "body"], fields: ["title", "body", "audience"], required: ["title"],
  },
  library_books: {
    table: "library_books", permission: "academic", scope: "school", order: "title",
    search: ["title", "author", "category"],
    fields: ["title", "author", "category", "isbn", "copies", "available"], required: ["title"],
  },
  book_loans: {
    table: "book_loans", permission: "academic", scope: "student_linked", order: "-loan_date",
    fields: ["book_id", "student_id", "loan_date", "due_date", "return_date", "status"],
    required: ["book_id", "student_id"],
  },
  transport_routes: {
    table: "transport_routes", permission: "academic", scope: "school", order: "title",
    search: ["title", "driver_name", "vehicle_plate"],
    fields: ["title", "driver_name", "driver_phone", "vehicle_plate", "capacity", "assigned_count", "notes"],
    required: ["title"],
  },
  support_tickets: {
    table: "support_tickets", permission: "comms", scope: "school", order: "-created_at",
    search: ["subject", "body"], fields: ["subject", "body", "status", "priority"], required: ["subject"],
  },
  audit_logs: {
    table: "audit_logs", permission: "settings", scope: "school", readOnly: true, order: "-created_at",
  },
  role_permissions: {
    table: "role_permissions", permission: "settings", scope: "school", order: "id",
    fields: ["role", "permission", "allowed"], required: ["role", "permission"],
  },
  users: {
    table: "users", permission: "users", scope: "users", order: "full_name",
    search: ["full_name", "username", "phone"],
    fields: ["full_name", "username", "role", "phone", "email", "is_active", "school_id"],
    required: ["full_name", "username", "role"],
  },
};

/* ---------------------------------------------------------------- helpers */

const safeUser = (row) => {
  const { password_hash, ...rest } = row;
  return rest;
};

export function pickFields(body, cfg) {
  const data = {};
  for (const field of cfg.fields || []) {
    if (body[field] === undefined) continue;
    const value = body[field];
    if (value === "" || value === null) data[field] = null;
    else if (BOOL_FIELDS.has(field)) data[field] = value === true || value === "true" || value === 1;
    else if (field === "options" && typeof value === "string") {
      try { data[field] = JSON.parse(value); } catch { data[field] = []; }
    } else data[field] = value;
  }
  return data;
}

export function scopeFor(req, cfg) {
  const role = req.role;
  const schoolId = req.schoolId;
  const classIds = req.classIds.length ? req.classIds : [-1];

  if (role === "super_admin") {
    if (cfg.scope === "announcements") return { sql: "TRUE", params: [] };
    return { sql: "TRUE", params: [] };
  }

  switch (cfg.scope) {
    case "users":
      return { sql: "school_id = $1", params: [schoolId] };
    case "students":
      if (SCHOOL_ROLES.includes(role)) return { sql: "school_id = $1", params: [schoolId] };
      if (role === "teacher") return { sql: "school_id = $1 AND class_id = ANY($2::int[])", params: [schoolId, classIds] };
      if (role === "student") return { sql: "id = $1", params: [req.studentId] };
      if (role === "parent") return { sql: "id = ANY($1::int[])", params: [req.childIds.length ? req.childIds : [-1]] };
      return { sql: "FALSE", params: [] };
    case "classes":
      if (SCHOOL_ROLES.includes(role)) return { sql: "school_id = $1", params: [schoolId] };
      return { sql: "school_id = $1 AND id = ANY($2::int[])", params: [schoolId, classIds] };
    case "student_linked":
      if (SCHOOL_ROLES.includes(role)) return { sql: "school_id = $1", params: [schoolId] };
      if (role === "teacher")
        return {
          sql: "school_id = $1 AND student_id IN (SELECT id FROM students WHERE class_id = ANY($2::int[]))",
          params: [schoolId, classIds],
        };
      if (role === "student") return { sql: "student_id = $1", params: [req.studentId] };
      if (role === "parent") return { sql: "student_id = ANY($1::int[])", params: [req.childIds.length ? req.childIds : [-1]] };
      return { sql: "FALSE", params: [] };
    case "class_linked":
      if (SCHOOL_ROLES.includes(role)) return { sql: "school_id = $1", params: [schoolId] };
      return { sql: "school_id = $1 AND class_id = ANY($2::int[])", params: [schoolId, classIds] };
    case "announcements":
      return { sql: "(school_id = $1 OR school_id IS NULL)", params: [schoolId] };
    case "school":
    default:
      return { sql: "school_id = $1", params: [schoolId] };
  }
}

/* ----------------------------------------------------------------- router */

export function buildResourceRouter(router) {
  router.use(async (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "برای ادامه وارد شوید." });
    req.role = req.user.role;
    req.schoolId = req.user.school_id;
    req.teacherId = null;
    req.classIds = [];
    req.studentId = -1;
    req.childIds = [];
    try {
      if (req.role === "teacher") {
        const t = await q("SELECT id FROM teachers WHERE user_id = $1 LIMIT 1", [req.user.id]);
        req.teacherId = t.rows[0]?.id ?? -1;
        const rows = await q("SELECT DISTINCT class_id FROM timetable WHERE teacher_id = $1 AND class_id IS NOT NULL", [req.teacherId]);
        req.classIds = rows.rows.map((r) => r.class_id);
      }
      if (req.role === "student") {
        const s = await q("SELECT id, class_id FROM students WHERE user_id = $1 LIMIT 1", [req.user.id]);
        req.studentId = s.rows[0]?.id ?? -1;
        req.classIds = s.rows[0]?.class_id ? [s.rows[0].class_id] : [];
      }
      if (req.role === "parent") {
        const s = await q(
          "SELECT s.id, s.class_id FROM students s JOIN student_parents sp ON sp.student_id = s.id WHERE sp.parent_user_id = $1",
          [req.user.id],
        );
        req.childIds = s.rows.map((r) => r.id);
        req.classIds = [...new Set(s.rows.map((r) => r.class_id).filter(Boolean))];
      }
      next();
    } catch (error) {
      next(error);
    }
  });

  router.param("resource", (req, res, next, value) => {
    const cfg = RESOURCES[value];
    if (!cfg) return res.status(404).json({ error: "منبع یافت نشد." });
    req.cfg = cfg;
    next();
  });

  router.get("/:resource", async (req, res, next) => {
    try {
      const cfg = req.cfg;
      if (!can(req, `${cfg.permission}.read`)) return res.status(403).json({ error: "دسترسی کافی ندارید." });
      const params = [];
      const clauses = [];
      const scope = scopeFor(req, cfg);
      if (scope.sql !== "TRUE") {
        clauses.push(scope.sql);
        params.push(...scope.params);
      }
      const allowed = new Set([...(cfg.fields || []), "id", "school_id"]);
      for (const [key, raw] of Object.entries(req.query)) {
        if (["page", "pageSize", "q", "sort", "includeArchived"].includes(key)) continue;
        if (!allowed.has(key) || raw === "" || raw === undefined) continue;
        params.push(raw);
        clauses.push(`${key} = $${params.length}`);
      }
      if (req.query.q && cfg.search?.length) {
        params.push(`%${String(req.query.q).trim()}%`);
        clauses.push(`(${cfg.search.map((c) => `${c}::text ILIKE $${params.length}`).join(" OR ")})`);
      }
      if (cfg.archivable && req.query.includeArchived !== "true") clauses.push("(status IS DISTINCT FROM 'archived')");

      const where = clauses.length ? clauses.map((c) => `(${c})`).join(" AND ") : "TRUE";
      const page = Math.max(1, Number(req.query.page) || 1);
      const pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize) || 20));
      const rawSort = String(req.query.sort || cfg.order || "id");
      const desc = rawSort.startsWith("-");
      const column = desc ? rawSort.slice(1) : rawSort;
      const sort = /^[a-z_]+$/.test(column) ? column : "id";

      const count = await q(`SELECT COUNT(*)::int AS total FROM ${cfg.table} WHERE ${where}`, params);
      const list = await q(
        `SELECT * FROM ${cfg.table} WHERE ${where} ORDER BY ${sort} ${desc ? "DESC" : "ASC"} NULLS LAST LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, pageSize, (page - 1) * pageSize],
      );
      res.json({
        items: cfg.table === "users" ? list.rows.map(safeUser) : list.rows,
        total: count.rows[0]?.total ?? 0,
        page,
        pageSize,
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/:resource/:id", async (req, res, next) => {
    try {
      const cfg = RESOURCES[req.params.resource];
      if (!cfg) return res.status(404).json({ error: "منبع یافت نشد." });
      if (!can(req, `${cfg.permission}.read`)) return res.status(403).json({ error: "دسترسی کافی ندارید." });
      const scope = scopeFor(req, cfg);
      const result = await q(`SELECT * FROM ${cfg.table} WHERE id = $1 AND (${scope.sql})`, [
        Number(req.params.id),
        ...scope.params,
      ]);
      const row = result.rows[0];
      if (!row) return res.status(404).json({ error: "رکورد یافت نشد." });
      res.json(cfg.table === "users" ? safeUser(row) : row);
    } catch (error) {
      next(error);
    }
  });

  router.post("/:resource", async (req, res, next) => {
    try {
      const cfg = RESOURCES[req.params.resource];
      if (!cfg) return res.status(404).json({ error: "منبع یافت نشد." });
      if (cfg.readOnly) return res.status(403).json({ error: "این بخش فقط خواندنی است." });
      if (!can(req, `${cfg.permission}.write`)) return res.status(403).json({ error: "اجازه ثبت ندارید." });

      const data = pickFields(req.body || {}, cfg);
      const missing = (cfg.required || []).filter((f) => data[f] === undefined || data[f] === null || data[f] === "");
      if (missing.length) return res.status(400).json({ error: "فیلدهای الزامی را تکمیل کنید.", fields: missing });

      if (cfg.table === "users") {
        if (String(req.body.password || "").length < 6)
          return res.status(400).json({ error: "رمز عبور حداقل ۶ نویسه باشد." });
        const duplicate = await q("SELECT 1 FROM users WHERE username = $1", [data.username]);
        if (duplicate.rowCount) return res.status(409).json({ error: "این نام کاربری قبلاً ثبت شده است." });
        data.password_hash = hashPassword(req.body.password);
        data.school_id = req.role === "super_admin" ? data.school_id || null : req.schoolId;
        if (data.role === "super_admin" && req.role !== "super_admin")
          return res.status(403).json({ error: "ساخت نقش مدیر سامانه مجاز نیست." });
      } else if (req.role === "super_admin") {
        data.school_id = req.body?.school_id ?? null;
      } else {
        data.school_id = req.schoolId;
      }

      if (cfg.teacherScoped && req.role === "teacher") {
        if (data.class_id && !req.classIds.includes(Number(data.class_id)))
          return res.status(403).json({ error: "این کلاس به شما اختصاص ندارد." });
        if (req.teacherId > 0) data.teacher_id = req.teacherId;
      }
      if (cfg.table === "counseling_records") data.counselor_id = req.user.id;
      if (cfg.table === "discipline_records") data.recorded_by = req.user.id;
      if (cfg.table === "expenses") data.recorded_by = req.user.id;
      if (cfg.table === "announcements") data.created_by = req.user.id;
      if (cfg.table === "students" && !data.status) data.status = "active";
      if (cfg.table === "invoices") {
        data.paid_toman = 0;
        if (!data.status) data.status = "unpaid";
      }

      const columns = Object.keys(data);
      if (!columns.length) return res.status(400).json({ error: "داده‌ای برای ثبت وجود ندارد." });
      const result = await q(
        `INSERT INTO ${cfg.table} (${columns.join(", ")}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING *`,
        columns.map((c) => data[c]),
      );
      await audit(req, "create", cfg.table, result.rows[0].id);
      res.status(201).json(cfg.table === "users" ? safeUser(result.rows[0]) : result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:resource/:id", async (req, res, next) => {
    try {
      const cfg = RESOURCES[req.params.resource];
      if (!cfg) return res.status(404).json({ error: "منبع یافت نشد." });
      if (cfg.readOnly) return res.status(403).json({ error: "این بخش فقط خواندنی است." });
      if (!can(req, `${cfg.permission}.write`)) return res.status(403).json({ error: "اجازه ویرایش ندارید." });

      const scope = scopeFor(req, cfg);
      const existing = await q(`SELECT * FROM ${cfg.table} WHERE id = $1 AND (${scope.sql})`, [
        Number(req.params.id),
        ...scope.params,
      ]);
      const row = existing.rows[0];
      if (!row) return res.status(404).json({ error: "رکورد یافت نشد یا دسترسی ندارید." });

      if (cfg.table === "grades" && row.is_published && req.role !== "principal" && req.role !== "super_admin")
        return res.status(403).json({ error: "نمره منتشرشده فقط با فرآیند اصلاح توسط مدیر قابل تغییر است." });

      const data = pickFields(req.body || {}, cfg);
      if (cfg.table === "users") {
        if (data.username) {
          const dup = await q("SELECT 1 FROM users WHERE username = $1 AND id <> $2", [data.username, row.id]);
          if (dup.rowCount) return res.status(409).json({ error: "این نام کاربری قبلاً ثبت شده است." });
        }
        if (req.role !== "super_admin" && data.school_id && Number(data.school_id) !== req.schoolId)
          return res.status(403).json({ error: "انتقال کاربر بین مدارس مجاز نیست." });
        if (req.role !== "super_admin" && data.role === "super_admin")
          return res.status(403).json({ error: "این نقش قابل تخصیص نیست." });
        if (req.body.password) data.password_hash = hashPassword(req.body.password);
      }
      if (cfg.teacherScoped && req.role === "teacher" && data.class_id && !req.classIds.includes(Number(data.class_id)))
        return res.status(403).json({ error: "این کلاس به شما اختصاص ندارد." });

      const columns = Object.keys(data);
      if (!columns.length) return res.status(400).json({ error: "تغییری ارسال نشده است." });
      const values = columns.map((c) => data[c]);
      const result = await q(
        `UPDATE ${cfg.table} SET ${columns.map((c, i) => `${c} = $${i + 1}`).join(", ")}${
          cfg.table === "users" ? ", updated_at = now()" : ""
        } WHERE id = $${columns.length + 1} RETURNING *`,
        [...values, Number(req.params.id)],
      );
      await audit(req, cfg.table === "grades" && row.is_published ? "correct" : "update", cfg.table, req.params.id);
      res.json(cfg.table === "users" ? safeUser(result.rows[0]) : result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  router.delete("/:resource/:id", async (req, res, next) => {
    try {
      const cfg = RESOURCES[req.params.resource];
      if (!cfg) return res.status(404).json({ error: "منبع یافت نشد." });
      if (cfg.readOnly) return res.status(403).json({ error: "این بخش فقط خواندنی است." });
      if (!can(req, `${cfg.permission}.write`)) return res.status(403).json({ error: "اجازه حذف ندارید." });

      const scope = scopeFor(req, cfg);
      const existing = await q(`SELECT * FROM ${cfg.table} WHERE id = $1 AND (${scope.sql})`, [
        Number(req.params.id),
        ...scope.params,
      ]);
      if (!existing.rows[0]) return res.status(404).json({ error: "رکورد یافت نشد." });

      if (cfg.table === "invoices") {
        await q("UPDATE invoices SET status = 'void' WHERE id = $1", [Number(req.params.id)]);
        await audit(req, "void", "invoices", req.params.id);
        return res.json({ ok: true, voided: true });
      }
      if (cfg.archivable) {
        await q(`UPDATE ${cfg.table} SET status = 'archived' WHERE id = $1`, [Number(req.params.id)]);
        await audit(req, "archive", cfg.table, req.params.id);
        return res.json({ ok: true, archived: true });
      }
      if (cfg.table === "users") {
        if (Number(req.params.id) === req.user.id)
          return res.status(400).json({ error: "حساب خودتان را نمی‌توانید حذف کنید." });
        await q("UPDATE users SET is_active = false, updated_at = now() WHERE id = $1", [Number(req.params.id)]);
        await audit(req, "deactivate", cfg.table, req.params.id);
        return res.json({ ok: true });
      }

      await q(`DELETE FROM ${cfg.table} WHERE id = $1`, [Number(req.params.id)]);
      await audit(req, "delete", cfg.table, Number(req.params.id));
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

}
