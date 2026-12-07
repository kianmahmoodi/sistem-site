import { q } from "./db.js";
import { audit } from "./auth.js";
import { pushNotify, rowsOf } from "./notify.js";

const todayStr = () => new Date().toISOString().slice(0, 10);
const STATUSES = ["present", "absent", "late", "excused", "early_leave"];

async function loadClass(req, classId) {
  const cls = (await q("SELECT * FROM class_rooms WHERE id = $1", [classId])).rows[0];
  if (!cls) return { error: "کلاس یافت نشد." };
  if (req.user.role !== "super_admin" && cls.school_id !== req.user.school_id) return { error: "این کلاس در مدرسه شما نیست." };
  if (req.user.role === "teacher") {
    const owns = await q(
      "SELECT 1 FROM timetable WHERE teacher_id = (SELECT id FROM teachers WHERE user_id = $1) AND class_id = $2 LIMIT 1",
      [req.user.id, classId],
    );
    if (!owns.rowCount) return { error: "این کلاس به شما اختصاص ندارد." };
  }
  return { cls };
}

export function attendanceRoutes(app) {
  app.get("/api/attendance/roster", async (req, res, next) => {
    try {
      const classId = Number(req.query.class_id);
      const date = String(req.query.date || todayStr());
      const period = Number(req.query.period || 0);
      if (!classId) return res.status(400).json({ error: "کلاس را انتخاب کنید." });
      const { cls, error } = await loadClass(req, classId);
      if (error) return res.status(403).json({ error });

      const students = rowsOf(
        await q(
          "SELECT id, full_name, student_no FROM students WHERE class_id = $1 AND status <> 'archived' ORDER BY full_name",
          [classId],
        ),
      );
      const existing = rowsOf(
        await q(
          "SELECT student_id, status, note FROM attendance WHERE class_id = $1 AND date = $2 AND COALESCE(period, 0) = $3",
          [classId, date, period],
        ),
      );
      const map = new Map(existing.map((r) => [r.student_id, r]));
      res.json({
        class: cls,
        date,
        period,
        students: students.map((s) => ({
          ...s,
          status: map.get(s.id)?.status || "",
          note: map.get(s.id)?.note || "",
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/attendance/bulk", async (req, res, next) => {
    try {
      const { class_id: classId, date, period = 0, records = [] } = req.body || {};
      if (!classId || !date || !Array.isArray(records) || !records.length)
        return res.status(400).json({ error: "کلاس، تاریخ و فهرست حضور الزامی است." });
      const { cls, error } = await loadClass(req, classId);
      if (error) return res.status(403).json({ error });

      let saved = 0;
      const absentees = [];
      for (const record of records) {
        if (!record?.student_id || !STATUSES.includes(record.status)) continue;
        await q(
          `INSERT INTO attendance (school_id, student_id, class_id, date, period, status, note, recorded_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           ON CONFLICT (student_id, date, period)
           DO UPDATE SET status = EXCLUDED.status, note = EXCLUDED.note, recorded_by = EXCLUDED.recorded_by`,
          [cls.school_id, record.student_id, classId, date, Number(period) || 0, record.status, record.note || "", req.user.id],
        );
        saved += 1;
        if (record.status === "absent") absentees.push(record.student_id);
      }
      let notified = 0;
      if (absentees.length) {
        const links = await q(
          `SELECT sp.parent_user_id, s.full_name FROM student_parents sp
             JOIN students s ON s.id = sp.student_id WHERE sp.student_id = ANY($1::int[])`,
          [absentees],
        );
        const byParent = new Map();
        for (const row of rowsOf(links)) {
          if (!byParent.has(row.parent_user_id)) byParent.set(row.parent_user_id, []);
          byParent.get(row.parent_user_id).push(row.full_name);
        }
        for (const [parentId, names] of byParent) {
          notified += await pushNotify(cls.school_id, [parentId], {
            title: `غیبت ${date}`,
            body: `${names.join("، ")} در تاریخ ${date} غایب بود.`,
            kind: "absence",
            link: "/app/attendance",
          });
        }
      }
      await audit(req, "attendance_bulk", "attendance", classId);
      res.json({ ok: true, saved, notified });
    } catch (error) {
      next(error);
    }
  });
}
