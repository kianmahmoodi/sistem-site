import crypto from "node:crypto";
import { q } from "./db.js";

const SESSION_DAYS = 7;
export const SESSION_COOKIE = "ss_session";

export function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, hash] = stored.split(":");
  const candidate = crypto.scryptSync(String(password), salt, 64).toString("hex");
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(candidate, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await q("INSERT INTO sessions (token, user_id, expires_at) VALUES ($1,$2,$3)", [
    token,
    userId,
    expires,
  ]);
  return { token, expires };
}

export function sessionCookie(token, expires) {
  const maxAge = Math.floor((expires.getTime() - Date.now()) / 1000);
  return `${SESSION_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}`;
}

export function clearCookie() {
  return `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`;
}

export function readCookie(req, name) {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

/* ------------------------------ permissions ------------------------------ */

export const ROLES = [
  "super_admin",
  "principal",
  "vice_principal",
  "finance",
  "teacher",
  "student",
  "parent",
  "counselor",
];

export const ROLE_LABELS = {
  super_admin: "مدیر سامانه",
  principal: "مدیر مدرسه",
  vice_principal: "معاون",
  finance: "مسئول مالی",
  teacher: "معلم",
  student: "دانش‌آموز",
  parent: "والد",
  counselor: "مشاور",
};

const SCHOOL_WIDE = [
  "students.read",
  "students.write",
  "teachers.read",
  "teachers.write",
  "classes.read",
  "classes.write",
  "subjects.read",
  "subjects.write",
  "academic.read",
  "academic.write",
  "attendance.read",
  "attendance.write",
  "grades.read",
  "grades.write",
  "grades.publish",
  "exams.read",
  "exams.write",
  "homework.read",
  "homework.write",
  "finance.read",
  "finance.write",
  "discipline.read",
  "discipline.write",
  "counseling.read",
  "counseling.write",
  "announcements.read",
  "announcements.write",
  "reports.read",
  "staff.read",
  "library.read",
  "transport.read",
  "tickets.write",
  "messages.use",
  "ai.use",
];

export const DEFAULT_PERMISSIONS = {
  principal: [
    "students.read", "students.write", "teachers.read", "teachers.write",
    "classes.read", "classes.write", "subjects.read", "subjects.write",
    "academic.read", "academic.write", "attendance.read", "attendance.write",
    "grades.read", "grades.write", "grades.publish", "exams.read", "exams.write",
    "homework.read", "homework.write", "finance.read", "finance.write",
    "discipline.read", "discipline.write", "counseling.read", "counseling.write",
    "announcements.read", "announcements.write", "comms.read", "comms.write",
    "analytics.read", "settings.read", "settings.write", "users.read", "users.write",
    "reports.read", "messages.use", "ai.use",
  ],
  vice_principal: [
    "students.read", "students.write", "classes.read", "subjects.read",
    "attendance.read", "attendance.write", "discipline.read", "discipline.write",
    "announcements.read", "announcements.write", "comms.read", "reports.read", "messages.use",
  ],
  finance: [
    "students.read", "classes.read", "finance.read", "finance.write",
    "reports.read", "comms.read", "announcements.read", "messages.use",
  ],
  teacher: [
    "students.read", "classes.read", "subjects.read", "academic.read",
    "attendance.read", "attendance.write", "grades.read", "grades.write",
    "exams.read", "exams.write", "homework.read", "homework.write",
    "announcements.read", "comms.read", "messages.use",
  ],
  student: [
    "students.read", "grades.read", "attendance.read", "homework.read",
    "exams.read", "announcements.read", "comms.read", "messages.use",
  ],
  parent: [
    "students.read", "grades.read", "attendance.read", "homework.read",
    "exams.read", "finance.read", "announcements.read", "comms.read", "messages.use",
  ],
  counselor: [
    "students.read", "grades.read", "classes.read", "subjects.read",
    "counseling.read", "counseling.write", "analytics.read",
    "announcements.read", "comms.read", "reports.read", "messages.use",
  ],
};

export const ALL_PERMISSIONS = [
  "students.read",
  "students.write",
  "teachers.read",
  "teachers.write",
  "classes.read",
  "classes.write",
  "subjects.read",
  "subjects.write",
  "academic.read",
  "academic.write",
  "attendance.read",
  "attendance.write",
  "grades.read",
  "grades.write",
  "grades.publish",
  "exams.read",
  "exams.write",
  "homework.read",
  "homework.write",
  "finance.read",
  "finance.write",
  "discipline.read",
  "discipline.write",
  "counseling.read",
  "counseling.write",
  "comms.read",
  "comms.write",
  "analytics.read",
  "settings.read",
  "settings.write",
  "users.read",
  "users.write",
];

const PERMISSION_PREFIX = {
  students: "students",
  teachers: "teachers",
  staff: "teachers",
  class_rooms: "classes",
  subjects: "subjects",
  academic_years: "academic",
  grade_levels: "academic",
  timetable: "academic",
  attendance: "attendance",
  grades: "grades",
  exams: "exams",
  exam_questions: "exams",
  homework: "homework",
  invoices: "finance",
  payments: "finance",
  expenses: "finance",
  tuition_plans: "finance",
  discipline_records: "discipline",
  counseling_records: "counseling",
  announcements: "comms",
  messages: "comms",
  notifications: "comms",
  support_tickets: "comms",
  library_books: "academic",
  book_loans: "academic",
  transport_routes: "academic",
  timetable: "academic",
  students_parents: "students",
};

export function defaultAllowed(role, permission) {
  if (role === "super_admin") return true;
  const list = SCHOOL_WIDE[role] || [];
  if (list.includes(permission)) return true;
  // read access implied by write access
  if (permission.endsWith(".read")) {
    return list.includes(permission.replace(/\.read$/, ".write"));
  }
  return false;
}

export async function permissionsFor(user) {
  if (user.role === "super_admin") return { all: true };
  const rows = (
    await q(
      "SELECT permission, allowed FROM role_permissions WHERE role = $1 AND (school_id = $2 OR school_id IS NULL)",
      [user.role, user.school_id],
    )
  ).rows;
  const map = {};
  for (const row of rows) map[row.permission] = row.allowed;
  return map;
}

export function can(req, permission) {
  if (!req.user) return false;
  if (req.user.role === "super_admin") return true;
  const override = req.perms?.[permission];
  if (typeof override === "boolean") return override;
  return (DEFAULT_PERMISSIONS[req.user.role] || []).includes(permission);
}

export function deny(res, message = "دسترسی مجاز نیست") {
  return res.status(403).json({ error: message });
}

/* ------------------------------ middleware ------------------------------ */

export async function attachSession(req, _res, next) {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return next();
  try {
    const { rows } = await q(
      `SELECT s.token, s.expires_at, u.*, sc.name AS school_name, sc.is_active AS school_active
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         LEFT JOIN schools sc ON sc.id = u.school_id
        WHERE s.token = $1`,
      [token],
    );
    const session = rows[0];
    if (!session) return next();
    if (new Date(session.expires_at).getTime() < Date.now()) {
      await q("DELETE FROM sessions WHERE token = $1", [token]);
      return next();
    }
    if (!u_active(session)) return next();
    req.user = {
      id: session.id,
      school_id: session.school_id,
      full_name: session.full_name,
      username: session.username,
      role: session.role,
      phone: session.phone,
      email: session.email,
      avatar_url: session.avatar_url,
      school_name: session.school_name || "",
    };
    req.perms = {};
    const perms = await q(
      "SELECT permission, allowed FROM role_permissions WHERE school_id IS NOT DISTINCT FROM $1 AND role = $2",
      [session.school_id, session.role],
    );
    for (const row of perms.rows) req.perms[row.permission] = row.allowed;
    next();
  } catch (error) {
    next(error);
  }
}

function u_active(row) {
  return row.is_active === true && row.school_active !== false;
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "برای ادامه وارد شوید." });
  next();
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "برای ادامه وارد شوید." });
    if (!can(req, permission))
      return res.status(403).json({ error: "دسترسی کافی برای این عملیات ندارید." });
    next();
  };
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "برای ادامه وارد شوید." });
    if (req.user.role !== "super_admin" && !roles.includes(req.user.role))
      return res.status(403).json({ error: "این بخش برای نقش شما در دسترس نیست." });
    next();
  };
}

export async function audit(req, action, entity, entityId, meta = null) {
  try {
    await q(
      "INSERT INTO audit_logs (school_id, user_id, action, entity, entity_id, meta) VALUES ($1,$2,$3,$4,$5,$6)",
      [
        req.user?.school_id || null,
        req.user?.id || null,
        action,
        entity ? String(entity) : null,
        entityId != null ? String(entityId) : null,
        meta ? JSON.stringify(meta) : null,
      ],
    );
  } catch {
    /* audit logging must never break the request */
  }
}
