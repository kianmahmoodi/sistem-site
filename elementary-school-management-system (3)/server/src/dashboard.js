import { q } from "./db.js";
import { can } from "./auth.js";
import { rowsOf } from "./notify.js";

const num = (value) => Number(value || 0);
const round1 = (value) => Math.round(num(value) * 10) / 10;
const todayStr = () => new Date().toISOString().slice(0, 10);

async function attendanceToday(schoolId) {
  const rows = rowsOf(
    await q(
      "SELECT status, COUNT(*)::int AS count FROM attendance WHERE school_id = $1 AND date = CURRENT_DATE GROUP BY status",
      [schoolId],
    ),
  );
  const get = (status) => num(rows.find((r) => r.status === status)?.count);
  return { present: get("present"), absent: get("absent"), late: get("late"), excused: get("excused") };
}

async function attendanceTrend(schoolId, days = 14, classIds = null) {
  const rows = rowsOf(
    await q(
      `SELECT date::text AS day,
              COUNT(*) FILTER (WHERE status = 'present')::int AS present,
              COUNT(*) FILTER (WHERE status = 'absent')::int AS absent,
              COUNT(*) FILTER (WHERE status = 'late')::int AS late
         FROM attendance
        WHERE school_id = $1 AND date > CURRENT_DATE - $2::int
          AND ($3::int[] IS NULL OR class_id = ANY($3::int[]))
        GROUP BY date ORDER BY date`,
      [schoolId, days, classIds],
    ),
  );
  return rows;
}

async function gradeDistribution(schoolId, classIds = null) {
  const rows = rowsOf(
    await q(
      `SELECT CASE
                WHEN (score / NULLIF(max_score,0) * 20) >= 17 THEN '17 تا 20'
                WHEN score / max_score * 20 >= 14 THEN '14 تا 17'
                WHEN score / max_score * 20 >= 10 THEN '10 تا 14'
                ELSE 'زیر 10' END AS bucket,
              COUNT(*)::int AS count
         FROM grades
        WHERE school_id = $1 AND ($2::int[] IS NULL OR class_id = ANY($2::int[]))
        GROUP BY 1`,
      [schoolId, classIds],
    ),
  );
  const order = ["زیر 10", "10 تا 14", "14 تا 17", "17 تا 20"];
  return order.map((bucket) => ({ bucket, count: num(rows.find((r) => r.bucket === bucket)?.count) }));
}

export function dashboardRoutes(app) {
  app.get("/api/dashboard", async (req, res, next) => {
    try {
      const role = req.user.role;
      const schoolId = req.user.school_id;
      const payload = { role, cards: [], charts: [], lists: [], quickActions: [] };

      if (role === "super_admin") {
        const totals = (
          await q(
            `SELECT (SELECT COUNT(*) FROM schools)::int AS schools,
                    (SELECT COUNT(*) FROM schools WHERE is_active)::int AS active_schools,
                    (SELECT COUNT(*) FROM students WHERE status <> 'archived')::int AS students,
                    (SELECT COUNT(*) FROM teachers WHERE is_active)::int AS teachers,
                    (SELECT COUNT(*) FROM users WHERE is_active)::int AS users,
                    (SELECT COUNT(*) FROM support_tickets WHERE status = 'open')::int AS tickets`,
          )
        ).rows[0];
        const revenue = (
          await q(
            `SELECT COALESCE(SUM(amount_toman),0)::bigint AS month FROM payments
              WHERE status = 'verified' AND paid_at >= date_trunc('month', CURRENT_DATE)`,
          )
        ).rows[0];
        const revenueRows = rowsOf(
          await q(
            `SELECT to_char(paid_at,'YYYY-MM') AS month, COALESCE(SUM(amount_toman),0)::bigint AS total
               FROM payments WHERE status = 'verified' GROUP BY 1 ORDER BY 1 DESC LIMIT 6`,
          ),
        ).reverse();
        const schools = rowsOf(
          await q(
            `SELECT s.id, s.name, s.code, s.is_active,
                    (SELECT COUNT(*) FROM students st WHERE st.school_id = s.id AND st.status <> 'archived')::int AS students,
                    (SELECT COUNT(*) FROM teachers t WHERE t.school_id = s.id)::int AS teachers
               FROM schools s ORDER BY s.id`,
          ),
        );
        payload.cards = [
          { label: "مدارس", value: num(totals.schools), hint: `${num(totals.active_schools)} مدرسه فعال` },
          { label: "دانش‌آموزان", value: num(totals.students) },
          { label: "معلمان", value: num(totals.teachers) },
          { label: "کاربران", value: num(totals.users) },
          { label: "درآمد این ماه", value: num(revenue.rows[0]?.month), format: "money" },
          { label: "تیکت‌های باز", value: num(totals.tickets) },
        ];
        payload.charts = [
          {
            title: "درآمد ماهانه پلتفرم",
            type: "bar",
            labels: revenue.rows.map((r) => r.month),
            series: [{ name: "درآمد", values: revenue.rows.map((r) => num(r.total)) }],
          },
          {
            title: "دانش‌آموزان هر مدرسه",
            type: "bar",
            labels: schools.map((s) => s.name),
            series: [{ name: "دانش‌آموز", values: schools.map((s) => num(s.students)) }],
          },
        ];
        payload.lists = [
          {
            title: "مدارس",
            columns: [
              { key: "name", label: "نام مدرسه" },
              { key: "code", label: "کد" },
              { key: "students", label: "دانش‌آموز" },
              { key: "teachers", label: "معلم" },
            ],
            rows: schools,
          },
        ];
        return res.json(payload);
      }

      const attendance = await attendanceToday(schoolId);
      const trend = await attendanceTrend(schoolId, 14);

      if (["principal", "vice_principal"].includes(role)) {
        const counts = (
          await q(
            `SELECT (SELECT COUNT(*) FROM students WHERE school_id=$1 AND status <> 'archived')::int AS students,
                    (SELECT COUNT(*) FROM teachers WHERE school_id=$1 AND is_active)::int AS teachers,
                    (SELECT COUNT(*) FROM class_rooms WHERE school_id=$1)::int AS classes,
                    (SELECT COUNT(*) FROM staff WHERE school_id=$1 AND is_active)::int AS staff,
                    (SELECT COUNT(*) FROM exams WHERE school_id=$1 AND exam_date >= CURRENT_DATE)::int AS exams,
                    (SELECT AVG(score / max_score * 20) FROM grades WHERE school_id=$1) AS average`,
            [schoolId],
          )
        ).rows[0];
        const finance = (
          await q(
            `SELECT COALESCE(SUM(paid_toman),0)::bigint AS collected,
                    COALESCE(SUM(amount_toman - discount_toman - paid_toman),0)::bigint AS outstanding
               FROM invoices WHERE school_id = $1 AND status <> 'void'`,
            [schoolId],
          )
        ).rows[0];
        const byClass = rowsOf(
          await q(
            `SELECT c.title, COUNT(s.id)::int AS count FROM class_rooms c
               LEFT JOIN students s ON s.class_id = c.id AND s.status <> 'archived'
              WHERE c.school_id = $1 GROUP BY c.title ORDER BY c.title`,
            [schoolId],
          ),
        );
        const monthly = rowsOf(
          await q(
            `SELECT to_char(paid_at,'YYYY-MM') AS month, COALESCE(SUM(amount_toman),0)::bigint AS total
               FROM payments WHERE school_id = $1 AND status = 'verified'
              GROUP BY 1 ORDER BY 1 DESC LIMIT 6`,
            [schoolId],
          ),
        ).reverse();
        const exams = rowsOf(
          await q(
            `SELECT e.title, e.exam_date, c.title AS class_title FROM exams e
               LEFT JOIN class_rooms c ON c.id = e.class_id
              WHERE e.school_id = $1 AND e.exam_date >= CURRENT_DATE
              ORDER BY e.exam_date LIMIT 6`,
            [schoolId],
          ),
        );
        const activity = rowsOf(
          await q(
            `SELECT a.action, a.entity, a.created_at, u.full_name FROM audit_logs a
               LEFT JOIN users u ON u.id = a.user_id
              WHERE a.school_id = $1 ORDER BY a.id DESC LIMIT 8`,
            [schoolId],
          ),
        );
        payload.cards = [
          { label: "دانش‌آموزان", value: num(counts.students) },
          { label: "معلمان", value: num(counts.teachers) },
          { label: "کلاس‌ها", value: num(counts.classes) },
          { label: "کارکنان", value: num(counts.staff) },
          { label: "حاضر امروز", value: attendance.present, tone: "success" },
          { label: "غایب امروز", value: attendance.absent, tone: "danger" },
          { label: "تأخیر امروز", value: attendance.late, tone: "warning" },
          { label: "میانگین تحصیلی", value: round1(counts.average), format: "score" },
          { label: "شهریه وصول‌شده", value: num(finance.collected), format: "money" },
          { label: "مانده مطالبات", value: num(finance.outstanding), format: "money", tone: "warning" },
          { label: "آزمون‌های پیش‌رو", value: num(counts.exams) },
        ];
        payload.charts = [
          {
            title: "روند حضور ۱۴ روز",
            type: "line",
            labels: trend.map((r) => r.day),
            series: [
              { name: "حاضر", values: trend.map((r) => num(r.present)) },
              { name: "غایب", values: trend.map((r) => num(r.absent)) },
            ],
          },
          {
            title: "دانش‌آموزان هر کلاس",
            type: "bar",
            labels: byClass.map((r) => r.title),
            series: [{ name: "دانش‌آموز", values: byClass.map((r) => num(r.count)) }],
          },
          {
            title: "وصول شهریه ۶ ماه",
            type: "bar",
            labels: monthly.map((r) => r.month),
            series: [{ name: "وصول", values: monthly.map((r) => num(r.total)) }],
          },
          {
            title: "توزیع نمرات",
            type: "bar",
            labels: (await gradeDistribution(schoolId)).map((r) => r.bucket),
            series: [{ name: "تعداد", values: (await gradeDistribution(schoolId)).map((r) => r.count) }],
          },
        ];
        payload.lists = [
          {
            title: "آزمون‌های پیش‌رو",
            columns: [
              { key: "title", label: "آزمون" },
              { key: "class_title", label: "کلاس" },
              { key: "exam_date", label: "تاریخ", format: "date" },
            ],
            rows: exams,
            empty: "آزمونی ثبت نشده است.",
          },
          {
            title: "آخرین فعالیت‌ها",
            columns: [
              { key: "full_name", label: "کاربر" },
              { key: "action", label: "عملیات" },
              { key: "created_at", label: "زمان", format: "datetime" },
            ],
            rows: activity,
          },
        ];
        payload.quickActions = [
          { label: "ثبت دانش‌آموز", to: "/app/students" },
          { label: "حضور و غیاب", to: "/app/attendance" },
          { label: "امور مالی", to: "/app/finance" },
          { label: "اطلاعیه جدید", to: "/app/announcements" },
        ];
        return res.json(payload);
      }

      if (role === "finance") {
        const totals = (
          await q(
            `SELECT COALESCE(SUM(amount_toman - discount_toman),0)::bigint AS billed,
                    COALESCE(SUM(paid_toman),0)::bigint AS collected,
                    COALESCE(SUM(amount_toman - discount_toman - paid_toman),0)::bigint AS outstanding
               FROM invoices WHERE school_id = $1 AND status <> 'void'`,
            [schoolId],
          )
        ).rows[0];
        const expenses = (
          await q("SELECT COALESCE(SUM(amount_toman),0)::bigint AS total FROM expenses WHERE school_id = $1", [schoolId])
        ).rows[0];
        const monthly = rowsOf(
          await q(
            `SELECT to_char(paid_at,'YYYY-MM') AS month, COALESCE(SUM(amount_toman),0)::bigint AS total
               FROM payments WHERE school_id = $1 AND status = 'verified'
              GROUP BY 1 ORDER BY 1 DESC LIMIT 6`,
            [schoolId],
          ),
        ).reverse();
        const unpaid = rowsOf(
          await q(
            `SELECT i.title, i.amount_toman - i.discount_toman - i.paid_toman AS remaining, i.due_date, s.full_name
               FROM invoices i LEFT JOIN students s ON s.id = i.student_id
              WHERE i.school_id = $1 AND i.status IN ('unpaid','partial') ORDER BY i.due_date LIMIT 8`,
            [schoolId],
          ),
        );
        payload.cards = [
          { label: "کل صورت‌حساب‌ها", value: num(totals.billed), format: "money" },
          { label: "وصول‌شده", value: num(totals.collected), format: "money", tone: "success" },
          { label: "مانده", value: num(totals.outstanding), format: "money", tone: "warning" },
          { label: "هزینه‌ها", value: num(expenses.total), format: "money", tone: "danger" },
        ];
        payload.charts = [
          {
            title: "درآمد ماهانه",
            type: "bar",
            labels: monthly.map((r) => r.month),
            series: [{ name: "درآمد", values: monthly.map((r) => num(r.total)) }],
          },
        ];
        payload.lists = [
          {
            title: "صورت‌حساب‌های پرداخت‌نشده",
            columns: [
              { key: "full_name", label: "دانش‌آموز" },
              { key: "title", label: "عنوان" },
              { key: "remaining", label: "مانده", format: "money" },
              { key: "due_date", label: "سررسید", format: "date" },
            ],
            rows: unpaid,
            empty: "مانده پرداخت‌نشده‌ای نیست.",
          },
        ];
        payload.quickActions = [
          { label: "ثبت پرداخت", to: "/app/finance" },
          { label: "صورت‌حساب جدید", to: "/app/finance" },
        ];
        return res.json(payload);
      }

      if (role === "teacher") {
        const teacher = (await q("SELECT id FROM teachers WHERE user_id = $1 LIMIT 1", [req.user.id])).rows[0];
        const teacherId = teacher?.id ?? -1;
        const classes = rowsOf(
          await q("SELECT DISTINCT class_id FROM timetable WHERE teacher_id = $1 AND class_id IS NOT NULL", [teacherId]),
        ).map((r) => r.class_id);
        const classIds = classes.length ? classes : [-1];
        const students = (
          await q("SELECT COUNT(*)::int AS c FROM students WHERE class_id = ANY($1::int[]) AND status <> 'archived'", [classIds])
        ).rows[0].c;
        const average = (
          await q(
            "SELECT AVG(score / max_score * 20) AS a FROM grades WHERE class_id = ANY($1::int[])",
            [classIds],
          )
        ).rows[0].a;
        const pending = (
          await q(
            `SELECT COUNT(*)::int AS c FROM homework_submissions hs
               JOIN homework h ON h.id = hs.homework_id
              WHERE h.teacher_id = $1 AND hs.score IS NULL`,
            [teacherId],
          )
        ).rows[0].c;
        const exams = rowsOf(
          await q(
            `SELECT title, exam_date FROM exams WHERE teacher_id = $1 AND exam_date >= CURRENT_DATE ORDER BY exam_date LIMIT 6`,
            [teacherId],
          ),
        );
        const byClass = rowsOf(
          await q(
            `SELECT c.title, AVG(g.score / g.max_score * 20) AS average
               FROM grades g JOIN class_rooms c ON c.id = g.class_id
              WHERE g.class_id = ANY($1::int[]) GROUP BY c.title`,
            [classIds],
          ),
        );
        payload.cards = [
          { label: "کلاس‌های من", value: classIds.length === 1 && classIds[0] === -1 ? 0 : classes.length },
          { label: "دانش‌آموزان", value: num(students) },
          { label: "میانگین کلاس‌ها", value: round1(average), format: "score" },
          { label: "پاسخ‌های نمره‌دهی‌نشده", value: num(pending), tone: "warning" },
        ];
        payload.charts = [
          {
            title: "میانگین کلاس‌ها",
            type: "bar",
            labels: byClass.map((r) => r.title),
            series: [{ name: "میانگین", values: byClass.map((r) => round1(r.average)) }],
          },
        ];
        payload.lists = [
          {
            title: "آزمون‌های پیش‌رو",
            columns: [
              { key: "title", label: "آزمون" },
              { key: "exam_date", label: "تاریخ", format: "date" },
            ],
            rows: exams,
          },
        ];
        payload.quickActions = [
          { label: "ثبت حضور", to: "/app/attendance" },
          { label: "ثبت نمره", to: "/app/grades" },
          { label: "تکلیف جدید", to: "/app/homework" },
        ];
        return res.json(payload);
      }

      if (role === "student") {
        const student = (await q("SELECT * FROM students WHERE user_id = $1 LIMIT 1", [req.user.id])).rows[0];
        const studentId = student?.id ?? -1;
        const average = (
          await q("SELECT AVG(score / max_score * 20) AS a FROM grades WHERE student_id = $1 AND is_published", [studentId])
        ).rows[0].a;
        const attendance = rowsOf(
          await q("SELECT status, COUNT(*)::int AS count FROM attendance WHERE student_id = $1 GROUP BY status", [studentId]),
        );
        const homework = rowsOf(
          await q(
            `SELECT h.title, h.due_date, s.title AS subject FROM homework h
               LEFT JOIN subjects s ON s.id = h.subject_id
              WHERE h.class_id = $1 AND h.due_date >= CURRENT_DATE ORDER BY h.due_date LIMIT 6`,
            [student.class_id ?? -1],
          ),
        );
        const exams = rowsOf(
          await q(
            "SELECT title, exam_date FROM exams WHERE class_id = $1 AND exam_date >= CURRENT_DATE ORDER BY exam_date LIMIT 6",
            [student.class_id ?? -1],
          ),
        );
        const subjects = rowsOf(
          await q(
            `SELECT s.title, AVG(g.score / g.max_score * 20) AS average FROM grades g
               JOIN subjects s ON s.id = g.subject_id
              WHERE g.student_id = $1 GROUP BY s.title ORDER BY s.title`,
            [studentId],
          ),
        );
        const present = num(attendance.find((r) => r.status === "present")?.count);
        const total = attendance.reduce((sum, r) => sum + num(r.count), 0);
        payload.cards = [
          { label: "میانگین کل", value: round1(average), format: "score" },
          { label: "درصد حضور", value: total ? Math.round((present / total) * 100) : 0, format: "percent" },
          { label: "تکالیف پیش‌رو", value: homework.length },
          { label: "آزمون‌های پیش‌رو", value: exams.length },
        ];
        payload.charts = [
          {
            title: "میانگین دروس",
            type: "bar",
            labels: subjects.map((r) => r.title),
            series: [{ name: "میانگین", values: subjects.map((r) => round1(r.average)) }],
          },
        ];
        payload.lists = [
          {
            title: "تکالیف پیش‌رو",
            columns: [
              { key: "title", label: "تکلیف" },
              { key: "subject", label: "درس" },
              { key: "due_date", label: "مهلت", format: "date" },
            ],
            rows: homework,
          },
        ];
        payload.quickActions = [
          { label: "نمرات من", to: "/app/grades" },
          { label: "برنامه هفتگی", to: "/app/timetable" },
          { label: "تکالیف", to: "/app/homework" },
        ];
        return res.json(payload);
      }

      if (role === "parent") {
        const children = rowsOf(
          await q(
            `SELECT s.*, c.title AS class_title FROM students s
               JOIN student_parents sp ON sp.student_id = s.id
               LEFT JOIN class_rooms c ON c.id = s.class_id
              WHERE sp.parent_user_id = $1 ORDER BY s.full_name`,
            [req.user.id],
          ),
        );
        const ids = children.length ? children.map((c) => c.id) : [-1];
        const averages = rowsOf(
          await q(
            `SELECT student_id, AVG(score / max_score * 20) AS average FROM grades
              WHERE student_id = ANY($1::int[]) GROUP BY student_id`,
            [ids],
          ),
        );
        const invoices = rowsOf(
          await q(
            `SELECT student_id, SUM(amount_toman - discount_toman - paid_toman)::bigint AS remaining
               FROM invoices WHERE student_id = ANY($1::int[]) AND status IN ('unpaid','partial') GROUP BY student_id`,
            [ids],
          ),
        );
        const attendance = rowsOf(
          await q(
            `SELECT student_id, COUNT(*) FILTER (WHERE status = 'present')::int AS present,
                    COUNT(*)::int AS total FROM attendance WHERE student_id = ANY($1::int[]) GROUP BY student_id`,
            [ids],
          ),
        );
        const enriched = children.map((child) => {
          const avg = averages.find((a) => a.student_id === child.id);
          const balance = invoices.find((r) => r.student_id === child.id);
          const att = attendance.find((r) => r.student_id === child.id);
          return {
            ...child,
            average: round1(avg?.average),
            outstanding: num(balance?.remaining),
            attendanceRate: att?.total ? Math.round((num(att.present) / num(att.total)) * 100) : null,
          };
        });
        payload.cards = [
          { label: "فرزندان", value: children.length },
          { label: "میانگین فرزندان", value: round1(children.length ? averages.reduce((s, r) => s + num(r.average), 0) / children.length : 0), format: "score" },
          { label: "مانده شهریه", value: invoices.reduce((s, r) => s + num(r.remaining), 0), format: "money", tone: "warning" },
        ];
        payload.lists = [
          {
            title: "وضعیت فرزندان",
            columns: [
              { key: "full_name", label: "نام" },
              { key: "class_title", label: "کلاس" },
              { key: "average", label: "میانگین", format: "score" },
              { key: "outstanding", label: "مانده شهریه", format: "money" },
            ],
            rows: enriched,
          },
        ];
        payload.quickActions = [
          { label: "کارنامه فرزند", to: "/app/report-cards" },
          { label: "پرداخت شهریه", to: "/app/finance" },
        ];
        return res.json(payload);
      }

      if (role === "counselor") {
        const classAvg = rowsOf(
          await q(
            `SELECT c.title, AVG(g.score / g.max_score * 20) AS average FROM grades g
               JOIN class_rooms c ON c.id = g.class_id
              WHERE g.school_id = $1 GROUP BY c.title ORDER BY c.title`,
            [schoolId],
          ),
        );
        const atRisk = rowsOf(
          await q(
            `SELECT s.id, s.full_name, c.title AS class_name, AVG(g.score / g.max_score * 20) AS average
               FROM students s
               LEFT JOIN class_rooms c ON c.id = s.class_id
               LEFT JOIN grades g ON g.student_id = s.id
              WHERE s.school_id = $1 AND s.status <> 'archived'
              GROUP BY s.id, c.title HAVING AVG(g.score / g.max_score * 20) < 14 OR AVG(g.score / g.max_score * 20) IS NULL
              ORDER BY average NULLS FIRST LIMIT 10`,
            [schoolId],
          ),
        );
        payload.cards = [
          { label: "دانش‌آموزان نیازمند پیگیری", value: atRisk.length, tone: "warning" },
          { label: "کلاس‌های پایش‌شده", value: rowsOf(await q("SELECT id FROM class_rooms WHERE school_id = $1", [schoolId])).length },
        ];
        payload.charts = [
          {
            title: "میانگین کلاس‌ها",
            type: "bar",
            labels: classAvg.map((r) => r.title),
            series: [{ name: "میانگین", values: classAvg.map((r) => round1(r.average)) }],
          },
        ];
        payload.lists = [
          {
            title: "دانش‌آموزان نیازمند پیگیری",
            columns: [
              { key: "full_name", label: "دانش‌آموز" },
              { key: "class_title", label: "کلاس" },
              { key: "average", label: "میانگین", format: "score" },
            ],
            rows: atRisk,
            empty: "مورد نگران‌کننده‌ای نیست.",
          },
        ];
        payload.quickActions = [{ label: "پرونده مشاوره", to: "/app/counseling" }];
        return res.json(payload);
      }

      payload.cards = [
        { label: "دانش‌آموزان", value: 0 },
      ];
      return res.json(payload);
    } catch (error) {
      next(error);
    }
  });
}
