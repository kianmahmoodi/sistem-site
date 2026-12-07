import { q } from "./db.js";
import { hashPassword } from "./auth.js";

const PASSWORD = "123456";

async function insertUser(schoolId, name, username, role) {
  return (
    await q(
      `INSERT INTO users (school_id, full_name, username, password_hash, role, is_active)
       VALUES ($1,$2,$3,$4,$5,true) RETURNING *`,
      [schoolId, name, username, hashPassword(PASSWORD), role],
    )
  ).rows[0];
}

export async function seedIfEmpty() {
  const existing = await q("SELECT COUNT(*)::int AS c FROM schools");
  if (Number(existing.rows[0].c) > 0) return;

  const plans = [];
  for (const plan of [
    ["پایه", 1500000, 150, 20],
    ["حرفه‌ای", 3500000, 500, 60],
    ["سازمانی", 7000000, 2000, 200],
  ]) {
    plans.push(
      (
        await q(
          `INSERT INTO subscription_plans (name, price_toman, max_students, max_teachers, features)
           VALUES ($1,$2,$3,$4,$5) RETURNING *`,
          [plan[0], plan[1], plan[2], plan[3], JSON.stringify(["حضور و غیاب", "کارنامه", "امور مالی"])],
        )
      ).rows[0],
    );
  }

  await insertUser(null, "مدیر سامانه", "superadmin", "super_admin");

  /* ------------------------------------------------------------- school 1 */
  const school = (
    await q(
      `INSERT INTO schools (name, code, city, address, phone, is_active)
       VALUES ('دبیرستان نمونه دانش', 'SCH-1001', 'تهران', 'خیابان ولیعصر، پلاک ۱۲۰', '02188776655', true) RETURNING *`,
    )
  ).rows[0];

  await q(
    `INSERT INTO subscriptions (school_id, plan_id, starts_at, ends_at, status)
     VALUES ($1,$2, CURRENT_DATE - 30, CURRENT_DATE + 300, 'active')`,
    [school.id, plans[1].id],
  );

  const principal = await insertUser(school.id, "مریم رضایی", "modir1", "principal");
  await insertUser(school.id, "علی کریمی", "moaven1", "vice_principal");
  const financeUser = await insertUser(school.id, "سعید محمدی", "mali1", "finance");
  const counselor = await insertUser(school.id, "زهرا احمدی", "moshaver1", "counselor");
  const teacherUser = await insertUser(school.id, "حسین نوری", "moallem1", "teacher");
  const studentUser = await insertUser(school.id, "سارا نوری", "danesh1", "student");
  const parentUser = await insertUser(school.id, "محمد نوری", "valed1", "parent");

  const year = (
    await q(
      `INSERT INTO academic_years (school_id, title, start_date, end_date, is_current)
       VALUES ($1,'۱۴۰۴-۱۴۰۵','2025-09-23','2026-06-20',true) RETURNING *`,
      [school.id],
    )
  ).rows[0];

  const levels = [];
  for (const [index, title] of ["پایه هفتم", "پایه هشتم", "پایه نهم"].entries()) {
    levels.push(
      (
        await q("INSERT INTO grade_levels (school_id, title, level) VALUES ($1,$2,$3) RETURNING *", [
          school.id, title, 7 + index,
        ])
      ).rows[0],
    );
  }

  const subjects = [];
  const subjectTitles = ["ریاضی", "علوم تجربی", "فارسی", "انگلیسی", "مطالعات اجتماعی", "قرآن"];
  for (let index = 0; index < subjectTitles.length; index += 1) {
    subjects.push(
      (
        await q("INSERT INTO subjects (school_id, title, coefficient) VALUES ($1,$2,$3) RETURNING *", [
          school.id, subjectTitles[index], index < 2 ? 3 : 2,
        ])
      ).rows[0],
    );
  }

  const teachers = [];
  const teacherSeed = [
    ["حسین نوری", "ریاضی", teacherUser.id],
    ["فاطمه صادقی", "علوم تجربی", null],
    ["رضا شریفی", "ادبیات فارسی", null],
  ];
  for (let index = 0; index < teacherSeed.length; index += 1) {
    const [name, field, userId] = teacherSeed[index];
    teachers.push(
      (
        await q(
          `INSERT INTO teachers (school_id, user_id, full_name, specialization, qualification, hire_date, base_salary_toman, phone)
           VALUES ($1,$2,$3,$4,'کارشناسی ارشد','2021-09-01',$5,$6) RETURNING *`,
          [school.id, userId, name, field, 18000000 + index * 2000000, `0912111000${index}`],
        )
      ).rows[0],
    );
  }

  const classes = [];
  for (let index = 0; index < levels.length; index += 1) {
    classes.push(
      (
        await q(
          `INSERT INTO class_rooms (school_id, grade_level_id, academic_year_id, title, capacity, homeroom_teacher_id, room)
           VALUES ($1,$2,$3,$4,30,$5,$6) RETURNING *`,
          [school.id, levels[index].id, year.id, `${levels[index].title} الف`, teachers[index].id, `کلاس ${101 + index}`],
        )
      ).rows[0],
    );
  }

  for (let c = 0; c < classes.length; c += 1) {
    for (let day = 0; day < 5; day += 1) {
      for (let period = 1; period <= 3; period += 1) {
        const subject = subjects[(day + period) % subjects.length];
        const teacher = teachers[(day + period) % teachers.length];
        await q(
          `INSERT INTO timetable (school_id, class_id, subject_id, teacher_id, day_index, period_index, start_time, end_time, room)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [school.id, classes[c].id, subject.id, teacher.id, day, period, `${7 + period}:30`, `${8 + period}:15`, classes[c].room],
        );
      }
    }
  }

  const firstNames = ["سارا", "امیر", "نیلوفر", "امیرحسین", "نگار", "پویا", "مهسا", "آرش", "الهام", "کیان", "سحر", "بهرام"];
  const lastNames = ["نوری", "رضایی", "کریمی", "محمدی", "احمدی", "حسینی", "کاظمی", "جعفری", "موسوی", "اکبری", "شریفی", "صادقی"];
  const students = [];
  for (let index = 0; index < 12; index += 1) {
    const cls = classes[Math.floor(index / 4)];
    const level = levels[Math.floor(index / 4)];
    const name = `${firstNames[index]} ${lastNames[index]}`;
    students.push(
      (
        await q(
          `INSERT INTO students (school_id, user_id, full_name, national_id, student_no, gender, birth_date, phone,
              address, class_id, grade_level_id, academic_year_id, enrollment_date, status, guardian_phone)
           VALUES ($1,$2,$3,$4,$5,$6,'2012-03-15',$7,'تهران',$8,$9,$10,'2025-09-23','active',$11) RETURNING *`,
          [
            school.id,
            index === 0 ? studentUser.id : null,
            name,
            `00123456${String(70 + index).padStart(2, "0")}`,
            `401${String(index + 1).padStart(4, "0")}`,
            index % 2 === 0 ? "female" : "male",
            `0912${String(1000000 + index)}`,
            cls.id,
            level.id,
            year.id,
            `0913${String(2000000 + index)}`,
          ],
        )
      ).rows[0],
    );
  }

  await q("INSERT INTO student_parents (school_id, student_id, parent_user_id, relation) VALUES ($1,$2,$3,'father')", [
    school.id, students[0].id, parentUser.id,
  ]);
  await q("INSERT INTO student_parents (school_id, student_id, parent_user_id, relation) VALUES ($1,$2,$3,'father')", [
    school.id, students[4].id, parentUser.id,
  ]);

  for (let s = 0; s < students.length; s += 1) {
    for (let j = 0; j < subjects.length; j += 1) {
      const continuous = 12 + ((s * 7 + j * 5) % 8);
      const final = 10 + ((s * 11 + j * 3) % 10);
      const teacher = teachers[j % teachers.length];
      await q(
        `INSERT INTO grades (school_id, student_id, subject_id, class_id, academic_year_id, term, kind, score, max_score, teacher_id, is_published)
         VALUES ($1,$2,$3,$4,$5,'term1','continuous',$6,20,$7,true)`,
        [school.id, students[s].id, subjects[j].id, students[s].class_id, year.id, continuous, teacher.id],
      );
      await q(
        `INSERT INTO grades (school_id, student_id, subject_id, class_id, academic_year_id, term, kind, score, max_score, teacher_id, is_published)
         VALUES ($1,$2,$3,$4,$5,'term1','final',$6,20,$7,true)`,
        [school.id, students[s].id, subjects[j].id, students[s].class_id, year.id, final, teacher.id],
      );
    }
    for (let day = 0; day < 10; day += 1) {
      const mod = (s + day) % 12;
      const status = mod === 0 ? "absent" : mod === 1 ? "late" : mod === 2 ? "excused" : "present";
      await q(
        `INSERT INTO attendance (school_id, student_id, class_id, date, period, status, recorded_by)
         VALUES ($1,$2,$3, CURRENT_DATE - $4::int, 0, $5, $6) ON CONFLICT DO NOTHING`,
        [school.id, students[s].id, students[s].class_id, day, status, principal.id],
      );
    }
    const invoice = (
      await q(
        `INSERT INTO invoices (school_id, student_id, academic_year_id, title, amount_toman, discount_toman, paid_toman, status, due_date)
         VALUES ($1,$2,$3,'شهریه سال تحصیلی',12000000,0,0,'unpaid', CURRENT_DATE + 20) RETURNING *`,
        [school.id, students[s].id, year.id],
      )
    ).rows[0];
    if (s < 6) {
      const payment = (
        await q(
          `INSERT INTO payments (school_id, invoice_id, student_id, amount_toman, method, status, paid_at, recorded_by)
           VALUES ($1,$2,$3,12000000,'cash','verified', now() - ($4::int || ' days')::interval, $5) RETURNING *`,
          [school.id, invoice.id, students[s].id, s * 3, financeUser.id],
        )
      ).rows[0];
      await q("UPDATE payments SET receipt_no = $1 WHERE id = $2", [`RC-${String(payment.id).padStart(6, "0")}`, payment.id]);
      await q("UPDATE invoices SET paid_toman = 12000000, status = 'paid' WHERE id = $1", [invoice.id]);
    }
  }

  for (let c = 0; c < classes.length; c += 1) {
    const exam = (
      await q(
        `INSERT INTO exams (school_id, class_id, subject_id, teacher_id, title, exam_date, duration_min, max_score, is_published)
         VALUES ($1,$2,$3,$4,$5, CURRENT_DATE + 5, 60, 20, true) RETURNING *`,
        [school.id, classes[c].id, subjects[c % subjects.length].id, teachers[c % teachers.length].id, `آزمون میان‌ترم ${subjects[c % subjects.length].title}`],
      )
    ).rows[0];
    const questions = [
      ["multiple", "حاصل ۷ × ۸ کدام است؟", ["48", "56", "64", "72"], 1],
      ["truefalse", "آب در دمای ۱۰۰ درجه می‌جوشد.", ["درست", "نادرست"], 0],
      ["descriptive", "مفهوم اصلی درس را توضیح دهید.", [], null],
    ];
    for (const [type, text, options, correct] of questions) {
      await q(
        `INSERT INTO exam_questions (school_id, exam_id, type, text, options, correct_index, points)
         VALUES ($1,$2,$3,$4,$5,$6,1)`,
        [school.id, exam.id, type, text, JSON.stringify(options), correct],
      );
    }
    await q(
      `INSERT INTO homework (school_id, class_id, subject_id, teacher_id, title, description, due_date)
       VALUES ($1,$2,$3,$4,$5,$6, CURRENT_DATE + 3)`,
      [school.id, classes[c].id, subjects[c].id, teachers[c].id, `تمرین ${subjects[c].title}`, "تمرین‌های فصل جاری را حل کنید."],
    );
  }

  await q(
    `INSERT INTO announcements (school_id, title, body, audience, created_by)
     VALUES ($1,'آغاز ثبت‌نام ترم دوم','ثبت‌نام ترم دوم از هفته آینده آغاز می‌شود.','all',$2)`,
    [school.id, principal.id],
  );
  await q(
    `INSERT INTO announcements (school_id, title, body, audience, created_by)
     VALUES ($1,'جلسه اولیا','جلسه اولیا و مربیان پنجشنبه ساعت ۱۰ برگزار می‌شود.','parents',$2)`,
    [school.id, principal.id],
  );

  await q(
    `INSERT INTO discipline_records (school_id, student_id, type, title, description, record_date, recorded_by)
     VALUES ($1,$2,'warning','تأخیر مکرر','تأخیر در سه روز متوالی', CURRENT_DATE - 3, $3)`,
    [school.id, students[2].id, principal.id],
  );
  await q(
    `INSERT INTO discipline_records (school_id, student_id, type, title, description, record_date, recorded_by)
     VALUES ($1,$2,'reward','همکاری در کلاس','کمک به هم‌کلاسی‌ها', CURRENT_DATE - 5, $3)`,
    [school.id, students[1].id, principal.id],
  );

  await q(
    `INSERT INTO counseling_records (school_id, student_id, counselor_id, session_date, notes, summary, follow_up)
     VALUES ($1,$2,$3, CURRENT_DATE - 2, 'افت نمرات ریاضی در دو ماه گذشته', 'نیاز به برنامه مطالعه هدفمند', 'پیگیری دو هفته آینده')`,
    [school.id, students[6].id, counselor.id],
  );

  const books = [];
  for (const [title, author, category] of [
    ["ریاضیات پایه هفتم", "محمود زنده‌دل", "درسی"],
    ["قصه‌های شاهنامه", "مهدی آذریزدی", "داستان"],
    ["دانشنامه علوم", "گروه نویسندگان", "علمی"],
  ]) {
    books.push(
      (
        await q(
          "INSERT INTO library_books (school_id, title, author, category, copies, available) VALUES ($1,$2,$3,$4,3,3) RETURNING *",
          [school.id, title, author, category],
        )
      ).rows[0],
    );
  }
  await q(
    `INSERT INTO book_loans (school_id, book_id, student_id, loan_date, due_date, status)
     VALUES ($1,$2,$3, CURRENT_DATE - 4, CURRENT_DATE + 6, 'borrowed')`,
    [school.id, books[0].id, students[0].id],
  );

  await q(
    `INSERT INTO transport_routes (school_id, title, driver_name, driver_phone, vehicle_plate, capacity, assigned_count)
     VALUES ($1,'مسیر شمال','اکبر رحیمی','09121000001','۱۱ ب ۲۲۳',20,14)`,
    [school.id],
  );
  await q(
    `INSERT INTO transport_routes (school_id, title, driver_name, driver_phone, vehicle_plate, capacity, assigned_count)
     VALUES ($1,'مسیر غرب','مهدی کاظمی','09121000002','۴۵ ج ۱۱۸',20,10)`,
    [school.id],
  );

  await q(
    `INSERT INTO support_tickets (school_id, subject, body, status, priority, created_by)
     VALUES ($1,'خطا در چاپ کارنامه','هنگام چاپ کارنامه صفحه سفید چاپ می‌شود.','open','high',$2)`,
    [school.id, principal.id],
  );

  await q(
    `INSERT INTO expenses (school_id, category, title, amount_toman, expense_date, recorded_by)
     VALUES ($1,'maintenance','تعمیر سیستم گرمایشی',4500000, CURRENT_DATE - 10, $2)`,
    [school.id, financeUser.id],
  );

  /* ------------------------------------------------------------- school 2 */
  const school2 = (
    await q(
      `INSERT INTO schools (name, code, city, address, phone, is_active)
       VALUES ('دبستان نور', 'SCH-2001', 'اصفهان', 'خیابان چهارباغ، پلاک ۸', '03132221111', true) RETURNING *`,
    )
  ).rows[0];
  await q(
    `INSERT INTO subscriptions (school_id, plan_id, starts_at, ends_at, status)
     VALUES ($1,$2, CURRENT_DATE - 10, CURRENT_DATE + 355, 'active')`,
    [school2.id, plans[0].id],
  );
  const principal2 = await insertUser(school2.id, "نگار موسوی", "modir2", "principal");
  const teacher2 = await insertUser(school2.id, "امیر کاظمی", "moallem2", "teacher");
  await insertUser(school2.id, "مینا رضایی", "danesh2", "student");

  const year2 = (
    await q(
      `INSERT INTO academic_years (school_id, title, start_date, end_date, is_current)
       VALUES ($1,'۱۴۰۴-۱۴۰۵','2025-09-23','2026-06-20',true) RETURNING *`,
      [school2.id],
    )
  ).rows[0];
  const level2 = (
    await q("INSERT INTO grade_levels (school_id, title, level) VALUES ($1,'پایه ششم',6) RETURNING *", [school2.id])
  ).rows[0];
  const subject2 = (
    await q("INSERT INTO subjects (school_id, title, coefficient) VALUES ($1,'ریاضی',3) RETURNING *", [school2.id])
  ).rows[0];
  const teacherRow2 = (
    await q(
      `INSERT INTO teachers (school_id, user_id, full_name, specialization, qualification, hire_date)
       VALUES ($1,$2,'امیر کاظمی','ریاضی','کارشناسی','2020-09-01') RETURNING *`,
      [school2.id, teacher2.id],
    )
  ).rows[0];
  const class2 = (
    await q(
      `INSERT INTO class_rooms (school_id, grade_level_id, academic_year_id, title, capacity, homeroom_teacher_id, room)
       VALUES ($1,$2,$3,'ششم الف',25,$4,'کلاس ۲۰۱') RETURNING *`,
      [school2.id, level2.id, year2.id, teacherRow2.id],
    )
  ).rows[0];
  const student2 = (
    await q(
      `INSERT INTO students (school_id, user_id, full_name, student_no, class_id, grade_level_id, academic_year_id, status)
       VALUES ($1,$2,'مینا رضایی','6010001',$3,$4,$5,'active') RETURNING *`,
      [school2.id, (await q("SELECT id FROM users WHERE username='danesh2'")).rows[0].id, class2.id, level2.id, year2.id],
    )
  ).rows[0];
  await q(
    `INSERT INTO grades (school_id, student_id, subject_id, class_id, academic_year_id, term, kind, score, max_score, teacher_id, is_published)
     VALUES ($1,$2,$3,$4,$5,'term1','final',18,20,$6,true)`,
    [school2.id, student2.id, subject2.id, class2.id, year2.id, teacherRow2.id],
  );
  await q(
    `INSERT INTO attendance (school_id, student_id, class_id, date, period, status, recorded_by)
     VALUES ($1,$2,$3, CURRENT_DATE, 0, 'present', $4) ON CONFLICT DO NOTHING`,
    [school2.id, student2.id, class2.id, principal2.id],
  );
  await q(
    `INSERT INTO announcements (school_id, title, body, audience, created_by)
     VALUES ($1,'خوش آمدید','به سامانه مدرسه نور خوش آمدید.','all',$2)`,
    [school2.id, principal2.id],
  );

  console.log("seed complete");
}
