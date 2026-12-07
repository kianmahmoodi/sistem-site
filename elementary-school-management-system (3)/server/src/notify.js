import { q } from "./db.js";

export const rowsOf = (result) => (Array.isArray(result) ? result : result?.rows || []);

export async function parentUserIds(studentIds) {
  if (!studentIds?.length) return [];
  return (
    await q("SELECT DISTINCT parent_user_id FROM student_parents WHERE student_id = ANY($1::int[])", [studentIds])
  ).rows.map((r) => r.parent_user_id);
}

export async function studentUserIds(studentIds) {
  if (!studentIds || !studentIds.length) return [];
  return (await q("SELECT user_id FROM students WHERE id = ANY($1::int[]) AND user_id IS NOT NULL", [studentIds]))
    .rows.map((r) => r.user_id);
}

/** Creates notifications, skipping any that already exist today for the same user + title. */
export async function pushNotify(schoolId, userIds, { title, body = "", kind = "info", link = "" }) {
  const targets = [...new Set((userIds || []).filter(Boolean))];
  if (!targets.length) return 0;
  const existing = await q(
    "SELECT user_id FROM notifications WHERE title = $1 AND created_at::date = CURRENT_DATE AND user_id = ANY($2::int[])",
    [title, targets],
  );
  const done = new Set(rowsOf(existing).map((r) => r.user_id));
  let created = 0;
  for (const userId of targets) {
    if (done.has(userId)) continue;
    await q(
      "INSERT INTO notifications (school_id, user_id, title, body, kind, link) VALUES ($1,$2,$3,$4,$5,$6)",
      [schoolId, userId, title, body, kind, link],
    );
    created += 1;
  }
  return created;
}

export const countOf = async (sql, params = []) =>
  Number((await q(sql, params)).rows[0]?.count || 0);
