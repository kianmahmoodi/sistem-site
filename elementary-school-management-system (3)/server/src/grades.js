import { q } from "./db.js";
import { audit } from "./auth.js";
import { pushNotify, parentUserIds, studentUserIds } from "./notify.js";

async function reachableStudent(req, studentId) {
  const student = (await q("SELECT * FROM students WHERE id = $1", [studentId])).rows[0];
  if (!student) return { error: "دانش‌آموز یافت نشد.", status: 404 };
  if (req.user.role === "super_admin") return { student };
  if (student.school_id !== req.user.school_id) return { error: "دسترسی ندارید.", status: 403 };
  if (req.user.role === "student") {
    const own = await q("SELECT 1 FROM students WHERE id = $1 AND user_id = $2", [studentId, req.user.id]);
    if (!own.rowCount) return { error: "دسترسی ندارید.", status: 403 };
  }
  if (req.user.role === "parent") {
    const own = await q("SELECT 1 FROM student_parents WHERE student_id = $1 AND parent_user_id = $2", [
      studentId, req.user.id,
    ]);
    if (!own.rowCount) return { error: "دسترسی ندارید.", status: 403 };
  }
  if (req.user.role === "teacher") {
    const owns = await q(
      "SELECT 1 FROM timetable WHERE teacher_id = (SELECT id FROM teachers WHERE user_id = $1) AND class_id = $2 LIMIT 1",
      [req.user.id, student.class_id],
    );
    if (!owns.rowCount) return { error: "این دانش‌آموز در کلاس‌های شما نیست.", status: 403 };
  }
  return { student };
}

export function gradeRoutes(app) {
  app.post("/api/grades/bulk", async (req, res, next) => {
    try {
      const classId = Number(req.body?.class_id);
      const subjectId = Number(req.body?.subject_id);
      const term = String(req.body?.term || "term1");
      const kind = String(req.body?.kind || "continuous");
      const maxScore = Number(req.body?.max_score || 20);
      const publish = Boolean(req.body?.publish);
      const entries = Array.isArray(req.body?.records) ? req.body.records : [];
      if (!classId || !subjectId || !entries.length)
        return res.status(400).json({ error: "کلاس، درس و نمرات الزامی است." });

      const cls = (await q("SELECT * FROM class_rooms WHERE id = $1", [classId])).rows[0];
      if (!cls) return res.status(404).json({ error: "کلاس یافت نشد." });
      if (req.user.role !== "super_admin" && cls.school_id !== req.user.school_id)
        return res.status(403).json({ error: "دسترسی ندارید." });

      let teacherId = null;
      if (req.user.role === "teacher") {
        const teacher = (await q("SELECT id FROM teachers WHERE user_id = $1 LIMIT 1", [req.user.id])).rows[0];
        teacherId = teacher?.id ?? null;
        const owns = await q("SELECT 1 FROM timetable WHERE teacher_id = $1 AND class_id = $2 LIMIT 1", [
          teacherId, classId,
        ]);
        if (!owns.rowCount) return res.status(403).json({ error: "این کلاس به شما اختصاص ندارد." });
      }
      const year = (
        await q("SELECT id FROM academic_years WHERE school_id = $1 AND is_current = true LIMIT 1", [cls.school_id])
      ).rows[0];

      let saved = 0;
      const studentIds = [];
      for (const entry of entries) {
        const raw = entry?.score;
        if (!entry?.student_id || raw === "" || raw === null || raw === undefined) continue;
        const score = Number(raw);
        if (Number.isNaN(score) || score < 0 || score > maxScore) continue;

        const existing = (
          await q(
            "SELECT id, is_published FROM grades WHERE student_id = $1 AND subject_id = $2 AND term = $3 AND kind = $4 LIMIT 1",
            [entry.student_id, subjectId, term, kind],
          )
        ).rows[0];
        if (existing?.is_published && !["principal", "super_admin"].includes(req.user.role)) continue;

        if (existing) {
          await q("UPDATE grades SET score = $1, max_score = $2, comment = $3, is_published = $4 WHERE id = $5", [
            score, maxScore, entry.comment || "", publish, existing.id,
          ]);
        } else {
          await q(
            `INSERT INTO grades (school_id, student_id, subject_id, class_id, academic_year_id, term, kind, score, max_score, comment, teacher_id, is_published)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
            [cls.school_id, entry.student_id, subjectId, classId, year?.id ?? null, term, kind, score, maxScore, entry.comment || "", teacherId, publish],
          );
        }
        saved += 1;
        studentIds.push(entry.student_id);
      }

      let notified = 0;
      if (publish && studentIds.length) {
        const parents = await parentUserIds(studentIds);
        const students = await studentUserIds(studentIds);
        notified = await pushNotify(cls.school_id, [...parents, ...students], {
          title: `نمره جدید در ${cls.title}`,
          body: "نمره تازه‌ای برای شما منتشر شد.",
          kind: "grade",
          link: "/app/grades",
        });
      }
      await audit(req, publish ? "grades_publish" : "grades_save", "grades", classId);
      res.json({ ok: true, saved, notified });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/grades/publish", async (req, res, next) => {
    try {
      const classId = Number(req.body?.class_id);
      const subjectId = Number(req.body?.subject_id);
      const term = String(req.body?.term || "term1");
      if (!classId || !subjectId) return res.status(400).json({ error: "کلاس و درس الزامی است." });
      const cls = (await q("SELECT * FROM class_rooms WHERE id = $1", [classId])).rows[0];
      if (!cls) return res.status(404).json({ error: "کلاس یافت نشد." });
      if (req.user.role !== "super_admin" && cls.school_id !== req.user.school_id)
        return res.status(403).json({ error: "دسترسی ندارید." });
      const result = await q(
        "UPDATE grades SET is_published = true WHERE class_id = $1 AND subject_id = $2 AND term = $3 RETURNING student_id",
        [classId, subjectId, term],
      );
      const studentIds = [...new Set(result.rows.map((r) => r.student_id))];
      const parents = await parentUserIds(studentIds);
      const students = await studentUserIds(studentIds);
      const notified = await pushNotify(cls.school_id, [...parents, ...students], {
        title: `نمره جدید در ${cls.title}`,
        body: "نمره تازه‌ای برای شما منتشر شد.",
        kind: "grade",
        link: "/app/grades",
      });
      await audit(req, "grades_publish", "grades", classId);
      res.json({ ok: true, published: studentIds.length, notified });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/report-card/:studentId", async (req, res, next) => {
    try {
      const studentId = Number(req.params.studentId);
      const term = String(req.query.term || "term1");
      const { student, error, status } = await reachableStudent(req, studentId);
      if (error) return res.status(status).json({ error });

      const school = (await q("SELECT * FROM schools WHERE id = $1", [student.school_id])).rows[0];
      const cls = student.class_id
        ? (await q("SELECT * FROM class_rooms WHERE id = $1", [student.class_id])).rows[0]
        : null;
      const level = student.grade_level_id
        ? (await q("SELECT * FROM grade_levels WHERE id = $1", [student.grade_level_id])).rows[0]
        : null;
      const year = student.academic_year_id
        ? (await q("SELECT * FROM academic_years WHERE id = $1", [student.academic_year_id])).rows[0]
        : (await q("SELECT * FROM academic_years WHERE school_id = $1 ORDER BY id DESC LIMIT 1", [student.school_id])).rows[0];

      const gradeRows = (
        await q(
          `SELECT g.*, s.title AS subject_title, s.coefficient
             FROM grades g JOIN subjects s ON s.id = g.subject_id
            WHERE g.student_id = $1 AND g.term = $2 ORDER BY s.title`,
          [studentId, term],
        )
      ).rows;

      const bySubject = new Map();
      for (const grade of gradeRows) {
        if (!bySubject.has(grade.subject_id)) {
          bySubject.set(grade.subject_id, {
            subject_id: grade.subject_id,
            title: grade.subject_title,
            coefficient: Number(grade.coefficient || 1),
            continuous: null,
            final: null,
            published: false,
          });
        }
        const entry = bySubject.get(grade.subject_id);
        const normalized = Math.round(((Number(grade.score) / Number(grade.max_score || 20)) * 20) * 10) / 10;
        if (grade.kind === "final") entry.final = normalized;
        else entry.continuous = normalized;
        if (grade.is_published) entry.published = true;
      }
      const subjects = [...bySubject.values()].map((entry) => {
        const values = [entry.continuous, entry.final].filter((value) => value !== null);
        const average = values.length
          ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10
          : null;
        return { ...entry, average };
      });
      const weighted = subjects.filter((s) => s.average !== null);
      const coefficientSum = weighted.reduce((sum, s) => sum + s.coefficient, 0);
      const overall = coefficientSum
        ? Math.round((weighted.reduce((sum, s) => sum + s.average * s.coefficient, 0) / coefficientSum) * 10) / 10
        : null;

      const attendance = (
        await q("SELECT status, COUNT(*)::int AS count FROM attendance WHERE student_id = $1 GROUP BY status", [studentId])
      ).rows;
      const discipline = (
        await q("SELECT type, COUNT(*)::int AS count FROM discipline_records WHERE student_id = $1 GROUP BY type", [studentId])
      ).rows;

      res.json({
        school,
        student,
        class: cls,
        gradeLevel: level,
        academicYear: year,
        term,
        subjects,
        overall,
        attendance,
        discipline,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  });
}
