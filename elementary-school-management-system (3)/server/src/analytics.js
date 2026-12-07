import { q } from "./db.js";
import { rowsOf } from "./notify.js";

const num = (value) => Number(value || 0);
const round1 = (value) => Math.round(num(value) * 10) / 10;
const fa = (value) => Number(value || 0).toLocaleString("fa-IR");

function filters(req) {
  const params = [req.user.school_id];
  const clauses = ["school_id = $1"];
  const push = (sql, value) => {
    params.push(value);
    clauses.push(sql.replace("$?", `$${params.length}`));
  };
  if (req.query.class_id) push("class_id = $?", Number(req.query.class_id));
  if (req.query.subject_id) push("subject_id = $?", Number(req.query.subject_id));
  if (req.query.teacher_id) push("teacher_id = $?", Number(req.query.teacher_id));
  if (req.query.from) push("date >= $?", req.query.from);
  if (req.query.to) push("date <= $?", req.query.to);
  return { params, where: clauses.join(" AND ") };
}

export function analyticsRoutes(app) {
  app.get("/api/analytics", async (req, res, next) => {
    try {
      if (!["principal", "vice_principal", "finance", "counselor", "super_admin"].includes(req.user.role))
        return res.status(403).json({ error: "دسترسی ندارید." });
      const schoolId = req.user.school_id;
      const params = [schoolId];
      const gradeClauses = ["g.school_id = $1"];
      const attClauses = ["a.school_id = $1"];
      if (req.query.class_id) {
        params.push(Number(req.query.class_id));
        gradeClauses.push(`g.class_id = $${params.length}`);
        attClauses.push(`a.class_id = $${params.length}`);
      }
      if (req.query.subject_id) {
        params.push(Number(req.query.subject_id));
        gradeClauses.push(`g.subject_id = $${params.length}`);
      }
      if (req.query.teacher_id) {
        params.push(Number(req.query.teacher_id));
        gradeClauses.push(`g.teacher_id = $${params.length}`);
        attClauses.push(`a.class_id IN (SELECT class_id FROM timetable WHERE teacher_id = $${params.length})`);
      }
      if (req.query.from) {
        params.push(req.query.from);
        attClauses.push(`a.date >= $${params.length}`);
      }
      if (req.query.to) {
        params.push(req.query.to);
        attClauses.push(`a.date <= $${params.length}`);
      }

      const gradeWhere = gradeClauses.join(" AND ");
      const attWhere = attClauses.join(" AND ");

      const overall = (
        await q(`SELECT AVG(g.score / g.max_score * 20) AS average, COUNT(*)::int AS count FROM grades g WHERE ${gradeWhere}`, params)
      ).rows[0];

      const byClass = rowsOf(
        await q(
          `SELECT c.title, AVG(g.score / g.max_score * 20) AS average, COUNT(g.id)::int AS count
             FROM grades g JOIN class_rooms c ON c.id = g.class_id
            WHERE ${gradeWhere} GROUP BY c.title ORDER BY average DESC`,
          params,
        ),
      );
      const bySubject = rowsOf(
        await q(
          `SELECT s.title, AVG(g.score / g.max_score * 20) AS average, COUNT(g.id)::int AS count
             FROM grades g JOIN subjects s ON s.id = g.subject_id
            WHERE ${gradeWhere} GROUP BY s.title ORDER BY average DESC`,
          params,
        ),
      );
      const attendanceByStatus = rowsOf(
        await q(`SELECT a.status, COUNT(*)::int AS count FROM attendance a WHERE ${attWhere} GROUP BY a.status`, params),
      );
      const attendanceTrend = rowsOf(
        await q(
          `SELECT a.date::text AS day,
                  COUNT(*) FILTER (WHERE a.status = 'present')::int AS present,
                  COUNT(*) FILTER (WHERE a.status = 'absent')::int AS absent
             FROM attendance a WHERE ${attWhere}
            GROUP BY a.date ORDER BY a.date DESC LIMIT 14`,
          params,
        ),
      ).reverse();
      const distribution = rowsOf(
        await q(
          `SELECT CASE WHEN g.score / g.max_score * 20 >= 17 THEN '17 تا 20'
                       WHEN g.score / g.max_score * 20 >= 14 THEN '14 تا 17'
                       WHEN g.score / g.max_score * 20 >= 10 THEN '10 تا 14'
                       ELSE 'زیر 10' END AS bucket, COUNT(*)::int AS count
             FROM grades g WHERE ${gradeWhere} GROUP BY 1`,
          params,
        ),
      );
      const buckets = ["زیر 10", "10 تا 14", "14 تا 17", "17 تا 20"];
      const workload = rowsOf(
        await q(
          `SELECT t.full_name, COUNT(tb.id)::int AS periods FROM timetable tb
             JOIN teachers t ON t.id = tb.teacher_id
            WHERE tb.school_id = $1 GROUP BY t.full_name ORDER BY periods DESC`,
          [schoolId],
        ),
      );
      const finance = (
        await q(
          `SELECT COALESCE(SUM(amount_toman - discount_toman),0)::bigint AS billed,
                  COALESCE(SUM(paid_toman),0)::bigint AS collected
             FROM invoices WHERE school_id = $1 AND status <> 'void'`,
          [schoolId],
        )
      ).rows[0];
      const expenses = (
        await q("SELECT COALESCE(SUM(amount_toman),0)::bigint AS total FROM expenses WHERE school_id = $1", [schoolId])
      ).rows[0];

      const present = num(attendanceByStatus.find((r) => r.status === "present")?.count);
      const totalAttendance = attendanceByStatus.reduce((sum, r) => sum + num(r.count), 0);

      res.json({
        cards: [
          { label: "میانگین کل", value: round1(overall.average), format: "score" },
          { label: "تعداد نمرات", value: num(overall.count) },
          { label: "درصد حضور", value: totalAttendance ? Math.round((present / totalAttendance) * 100) : 0, format: "percent" },
          { label: "شهریه وصول‌شده", value: num(finance.collected), format: "money" },
          { label: "هزینه‌ها", value: num(expenses.total), format: "money" },
        ],
        charts: [
          {
            title: "عملکرد کلاس‌ها",
            type: "bar",
            labels: byClass.map((r) => r.title),
            series: [{ name: "میانگین", values: byClass.map((r) => round1(r.average)) }],
          },
          {
            title: "عملکرد دروس",
            type: "bar",
            labels: bySubject.map((r) => r.title),
            series: [{ name: "میانگین", values: bySubject.map((r) => round1(r.average)) }],
          },
          {
            title: "روند حضور",
            type: "line",
            labels: attendanceTrend.map((r) => r.day),
            series: [
              { name: "حاضر", values: attendanceTrend.map((r) => num(r.present)) },
              { name: "غایب", values: attendanceTrend.map((r) => num(r.absent)) },
            ],
          },
          {
            title: "توزیع نمرات",
            type: "bar",
            labels: buckets,
            series: [{ name: "تعداد", values: buckets.map((b) => num(distribution.find((r) => r.bucket === b)?.count)) }],
          },
          {
            title: "بار آموزشی معلمان",
            type: "bar",
            labels: workload.map((r) => r.full_name),
            series: [{ name: "ساعت هفتگی", values: workload.map((r) => num(r.periods)) }],
          },
        ],
        tables: [
          {
            title: "عملکرد دروس",
            columns: [
              { key: "title", label: "درس" },
              { key: "average", label: "میانگین", format: "score" },
              { key: "count", label: "تعداد نمره" },
            ],
            rows: bySubject.map((r) => ({ ...r, average: round1(r.average) })),
          },
        ],
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/counseling/at-risk", async (req, res, next) => {
    try {
      if (!["counselor", "principal", "vice_principal", "super_admin"].includes(req.user.role))
        return res.status(403).json({ error: "دسترسی ندارید." });
      const rows = rowsOf(
        await q(
          `SELECT s.id, s.full_name, c.title AS class_name,
                  AVG(g.score / g.max_score * 20) AS average,
                  COUNT(g.id)::int AS grade_count
             FROM students s
             LEFT JOIN class_rooms c ON c.id = s.class_id
             LEFT JOIN grades g ON g.student_id = s.id
            WHERE s.school_id = $1 AND s.status <> 'archived'
            GROUP BY s.id, c.title
           HAVING AVG(g.score / g.max_score * 20) < 15 OR COUNT(g.id) = 0
            ORDER BY average NULLS FIRST LIMIT 30`,
        [req.user.school_id],
        ),
      );
      res.json({ items: rows });
    } catch (error) {
      next(error);
    }
  });
}

export function aiRoutes(app) {
  app.post("/api/ai/ask", async (req, res, next) => {
    try {
      const question = String(req.body?.question || "").trim();
      if (!question) return res.status(400).json({ error: "پرسش خود را بنویسید." });
      const role = req.user.role;
      const schoolId = req.user.school_id;
      const text = question.replace(/[؟?]/g, "");
      const sources = [];
      const lines = [];

      const wants = (words) => words.some((word) => text.includes(word));

      if (wants(["غیبت", "حضور", "غایب", "تأخیر", "تاخیر"])) {
        const summary = rowsOf(
          await q(
            `SELECT status, COUNT(*)::int AS count FROM attendance
              WHERE school_id = $1 AND date > CURRENT_DATE - 30 GROUP BY status`,
            [schoolId],
          ),
        );
        const present = num(summary.find((r) => r.status === "present")?.count);
        const total = summary.reduce((sum, r) => sum + num(r.count), 0);
        const absent = num(summary.find((r) => r.status === "absent")?.count);
        const late = num(summary.find((r) => r.status === "late")?.count);
        sources.push("attendance (۳۰ روز گذشته)");
        lines.push(`در ۳۰ روز گذشته ${fa(total)} ثبت حضور انجام شده است.`);
        lines.push(`حاضر: ${fa(present)} — غایب: ${fa(absent)} · تأخیر: ${fa(late)}`);
        if (total) lines.push(`نرخ حضور ${percent(present / total)} است.`);
        if (absent > 0)
          lines.push(
            "پیشنهاد: فهرست غیبت‌های تکرارشونده را بررسی کنید و برای دانش‌آموزان با بیش از ۳ غیبت، پیگیری با والدین انجام شود.",
          );
      } else if (wants(["مالی", "شهریه", "پرداخت", "درآمد", "مانده", "هزینه"])) {
        if (!["principal", "finance", "super_admin"].includes(role)) {
          return res.json({
            answer: "گزارش‌های مالی برای نقش شما در دسترس نیست. برای دیدن مانده شهریه فرزندتان از بخش «شهریه» استفاده کنید.",
            sources: ["مجوزهای نقش"],
            generated: true,
          });
        }
        const invoices = (
          await q(
            `SELECT COALESCE(SUM(amount_toman - discount_toman),0)::bigint AS billed,
                    COALESCE(SUM(paid_toman),0)::bigint AS collected
               FROM invoices WHERE school_id = $1 AND status <> 'void'`,
            [schoolId],
          )
        ).rows[0];
        const expenses = (
          await q("SELECT COALESCE(SUM(amount_toman),0)::bigint AS total FROM expenses WHERE school_id = $1", [schoolId])
        ).rows[0];
        const billed = num(invoices.billed);
        const collected = num(invoices.collected);
        const outstanding = Math.max(0, billed - collected);
        lines.push(`مجموع صورت‌حساب‌ها ${fa(billed)} تومان و وصول‌شده ${fa(collected)} تومان است.`);
        lines.push(`مانده مطالبات ${fa(outstanding)} تومان و هزینه‌های ثبت‌شده ${fa(expenses?.total)} تومان است.`);
        lines.push(
          billed > 0
            ? `نرخ وصول ${fa(Math.round((collected / billed) * 100))}٪ است.`
            : "هنوز صورت‌حسابی ثبت نشده است.",
        );
        sources.push("جدول صورت‌حساب‌ها و پرداخت‌ها");
      } else if (wants(["نمره", "میانگین", "عملکرد", "تحصیلی", "کارنامه"])) {
        const subjects = rowsOf(
          await q(
            `SELECT s.title, AVG(g.score / g.max_score * 20) AS average
               FROM grades g JOIN subjects s ON s.id = g.subject_id
              WHERE g.school_id = $1 GROUP BY s.title ORDER BY average`,
            [schoolId],
          ),
        );
        const average = rowsOf(
          await q("SELECT AVG(score / max_score * 20) AS average FROM grades WHERE school_id = $1", [schoolId]),
        )[0]?.average;
        if (average) lines.push(`میانگین کل مدرسه ${round1(average)} از ۲۰ است.`);
        if (subjects.length) {
          const weakest = subjects[0];
          const strongest = subjects.slice(-1)[0];
          lines.push(`ضعیف‌ترین درس «${weakest.title}» با میانگین ${round1(weakest.average)} و قوی‌ترین درس «${strongest.title}» با میانگین ${round1(strongest.average)} است.`);
          lines.push("پیشنهاد: برای درس با کمترین میانگین، کلاس جبرانی کوتاه و پیگیری فردی دانش‌آموزان زیر ۱۰ در نظر بگیرید.");
        }
        sources.push("grades");
      } else if (wants(["سوال", "آزمون", "امتحان"]) && role === "teacher") {
        const subject = rowsOf(
          await q("SELECT title FROM subjects WHERE school_id = $1 ORDER BY title LIMIT 1", [schoolId]),
        )[0];
        lines.push(`پیش‌نویس سوال برای درس «${subject?.title || "درس انتخابی"}»:`);
        lines.push("۱) مفهوم اصلی درس را در سه سطر توضیح دهید.");
        lines.push("۲) دو مثال از کاربرد مفهوم در زندگی روزمره بنویسید.");
        lines.push("۳) کدام گزینه درست است؟ (چهار گزینه طراحی شود)");
        lines.push("۴) یک مسئله ترکیبی طراحی و حل کنید.");
        lines.push("۵) تفاوت دو مفهوم اصلی درس را در یک بند توضیح دهید.");
        lines.push("این موارد فقط پیش‌نویس هستند و پیش از استفاده باید بازبینی شوند.");
      } else if (wants(["برنامه", "مطالعه", "درس"]) && role === "student") {
        const student = (await q("SELECT id FROM students WHERE user_id = $1 LIMIT 1", [req.user.id])).rows[0];
        const subjects = rowsOf(
          await q(
            `SELECT s.title, AVG(g.score / g.max_score * 20) AS average FROM grades g
               JOIN subjects s ON s.id = g.subject_id
              WHERE g.student_id = $1 GROUP BY s.title ORDER BY AVG(g.score / g.max_score * 20) LIMIT 3`,
            [student?.id ?? -1],
          ),
        );
        if (subjects.length) {
          lines.push("برنامه پیشنهادی مطالعه بر اساس ضعیف‌ترین دروس:");
          subjects.forEach((subject, index) => {
            lines.push(`${index + 1}. ${subject.title}: سه جلسه ۴۵ دقیقه‌ای در هفته، با مرور آزمون قبلی.`);
          });
          lines.push("پیشنهاد کلی است و جایگزین نظر معلم نیست.");
        } else {
          lines.push("برای ساخت برنامه مطالعه ابتدا نمرات شما باید ثبت شود.");
        }
      } else {
        const counts = (
          await q(
            `SELECT (SELECT COUNT(*) FROM students WHERE school_id = $1 AND status <> 'archived')::int AS students,
                    (SELECT COUNT(*) FROM teachers WHERE school_id = $1)::int AS teachers,
                    (SELECT AVG(score / max_score * 20) FROM grades WHERE school_id = $1) AS average`,
            [schoolId],
          )
        ).rows[0];
        lines.push(`این مدرسه ${fa(counts.students)} دانش‌آموز و ${fa(counts.teachers)} معلم دارد.`);
        if (counts.average) lines.push(`میانگین نمرات ثبت‌شده ${round1(counts.average)} از ۲۰ است.`);
        lines.push("برای تحلیل دقیق‌تر می‌توانید درباره حضور و غیاب، عملکرد دروس یا وضعیت مالی بپرسید.");
      }

      res.json({
        answer: lines.join("\n"),
        sources: [],
        generated: true,
        disclaimer: "این پاسخ به‌صورت خودکار از داده‌های مجاز همین مدرسه ساخته شده و جایگزین تصمیم مدیر یا مشاور نیست.",
      });
    } catch (error) {
      next(error);
    }
  });
}
