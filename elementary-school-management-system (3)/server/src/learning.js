import { q } from "./db.js";
import { audit } from "./auth.js";

const rowsOf = (result) => (Array.isArray(result) ? result : result?.rows || []);

export function learningRoutes(app) {
  /* -------------------------------------------------------------- homework */

  app.get("/api/homework/:id/submissions", async (req, res, next) => {
    try {
      const homeworkId = Number(req.params.id);
      const homework = (await q("SELECT * FROM homework WHERE id = $1", [homeworkId])).rows[0];
      if (!homework) return res.status(404).json({ error: "تکلیف یافت نشد." });
      if (req.user.role !== "super_admin" && homework.school_id !== req.user.school_id)
        return res.status(403).json({ error: "دسترسی ندارید." });
      const list = rowsOf(
        await q(
          `SELECT hs.*, s.full_name FROM homework_submissions hs
             JOIN students s ON s.id = hs.student_id
            WHERE hs.homework_id = $1 ORDER BY hs.submitted_at DESC`,
          [homeworkId],
        ),
      );
      res.json({ items: list });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/homework/:id/submit", async (req, res, next) => {
    try {
      const homeworkId = Number(req.params.id);
      const homework = (await q("SELECT * FROM homework WHERE id = $1", [homeworkId])).rows[0];
      if (!homework) return res.status(404).json({ error: "تکلیف یافت نشد." });
      const student = (await q("SELECT * FROM students WHERE user_id = $1 LIMIT 1", [req.user.id])).rows[0];
      if (!student) return res.status(403).json({ error: "فقط دانش‌آموز می‌تواند تکلیف تحویل دهد." });
      if (student.class_id !== homework.class_id)
        return res.status(403).json({ error: "این تکلیف برای کلاس شما نیست." });
      const content = String(req.body?.content || "").trim();
      const attachment = String(req.body?.attachment_url || "").trim();
      if (!content && !attachment) return res.status(400).json({ error: "پاسخ یا فایل تکلیف را وارد کنید." });
      const result = await q(
        `INSERT INTO homework_submissions (homework_id, school_id, student_id, content, attachment_url)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (homework_id, student_id)
         DO UPDATE SET content = EXCLUDED.content, attachment_url = EXCLUDED.attachment_url, submitted_at = now()
         RETURNING *`,
        [homeworkId, homework.school_id, student.id, content, attachment],
      );
      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/homework/submissions/:id", async (req, res, next) => {
    try {
      const submission = (await q("SELECT * FROM homework_submissions WHERE id = $1", [Number(req.params.id)])).rows[0];
      if (!submission) return res.status(404).json({ error: "پاسخ یافت نشد." });
      if (req.user.role !== "super_admin" && submission.school_id !== req.user.school_id)
        return res.status(403).json({ error: "دسترسی ندارید." });
      if (!["teacher", "principal", "super_admin"].includes(req.user.role))
        return res.status(403).json({ error: "اجازه نمره‌دهی ندارید." });
      const score = Number(req.body?.score);
      if (Number.isNaN(score) || score < 0) return res.status(400).json({ error: "نمره معتبر نیست." });
      const updated = await q("UPDATE homework_submissions SET score = $1, feedback = $2 WHERE id = $3 RETURNING *", [
        score, String(req.body?.feedback || ""), submission.id,
      ]);
      res.json(updated.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  /* ----------------------------------------------------------------- exams */

  app.get("/api/exams/:id/questions", async (req, res, next) => {
    try {
      const examId = Number(req.params.id);
      const exam = (await q("SELECT * FROM exams WHERE id = $1", [examId])).rows[0];
      if (!exam) return res.status(404).json({ error: "آزمون یافت نشد." });
      if (req.user.role !== "super_admin" && exam.school_id !== req.user.school_id)
        return res.status(403).json({ error: "دسترسی ندارید." });
      const questions = rowsOf(
        await q("SELECT * FROM exam_questions WHERE exam_id = $1 ORDER BY id", [examId]),
      ).map((question) =>
        ["student", "parent"].includes(req.user.role)
          ? { id: question.id, type: question.type, text: question.text, options: question.options, points: question.points }
          : question,
      );
      res.json({ exam, questions });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/exams/:id/submit", async (req, res, next) => {
    try {
      const examId = Number(req.params.id);
      const exam = (await q("SELECT * FROM exams WHERE id = $1", [examId])).rows[0];
      if (!exam) return res.status(404).json({ error: "آزمون یافت نشد." });
      const student = (await q("SELECT * FROM students WHERE user_id = $1 LIMIT 1", [req.user.id])).rows[0];
      if (!student) return res.status(403).json({ error: "فقط دانش‌آموز می‌تواند در آزمون شرکت کند." });
      if (student.class_id !== exam.class_id) return res.status(403).json({ error: "این آزمون برای کلاس شما نیست." });

      const questions = rowsOf(await q("SELECT * FROM exam_questions WHERE exam_id = $1", [examId]));
      const answers = req.body?.answers || {};
      let score = 0;
      let objectiveTotal = 0;
      let needsManual = false;
      for (const question of questions) {
        const points = Number(question.points || 1);
        if (question.type === "multiple" || question.type === "truefalse") {
          objectiveTotal += question.points ? Number(question.points) : 1;
          const given = answers[question.id];
          if (given !== undefined && given !== null && Number(given) === Number(question.correct_index)) {
            score += question.points ? Number(question.points) : 1;
          }
        } else {
          needsManual = true;
        }
      }
      const normalized = objectiveTotal
        ? Math.round((score / objectiveTotal) * Number(exam.max_score || 20) * 10) / 10
        : 0;

      await q("DELETE FROM exam_submissions WHERE exam_id = $1 AND student_id = $2", [examId, student.id]);
      const result = await q(
        `INSERT INTO exam_submissions (exam_id, school_id, student_id, answers, score, status)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [examId, exam.school_id, student.id, JSON.stringify(answers), normalized, needsManual ? "pending_review" : "graded"],
      );
      await audit(req, "exam_submit", "exam_submissions", result.rows[0].id);
      res.json({ ok: true, submission: result.rows[0], score: normalized, needsManual });
    } catch (error) {
      next(error);
    }
  });
}
