import { useMemo } from "react";
import { useAuth } from "@/lib/auth";
import type { ResourceConfig } from "@/pages/ResourcePage";

export function useConfigs(): Record<string, ResourceConfig> {
  const { data } = useAuth();
  const classes = (data?.classes || []).map((row) => ({ value: row.id, label: row.title }));
  const students = (data?.students || []).map((row) => ({ value: row.id, label: row.full_name }));
  const teachers = (data?.teachers || []).map((row) => ({ value: row.id, label: row.full_name }));
  const years = (data?.academicYears || []).map((row) => ({ value: row.id, label: row.title }));
  const levels = (data?.gradeLevels || []).map((row) => ({ value: row.id, label: row.title }));
  const subjects = (data?.subjects || []).map((row) => ({ value: row.id, label: row.title }));
  const schools = (data?.schools || []).map((row) => ({ value: row.id, label: row.name }));
  const plans = (data?.plans || []).map((row) => ({ value: row.id, label: row.name }));

  return useMemo(
    () => ({
      students: {
        endpoint: "students",
        title: "دانش‌آموزان",
        description: "پرونده دانش‌آموزان، کلاس و اطلاعات تماس",
        fields: [
          { key: "full_name", label: "نام و نام خانوادگی", required: true },
          { key: "national_id", label: "کد ملی" },
          { key: "student_no", label: "شماره دانش‌آموزی" },
          { key: "gender", label: "جنسیت", type: "select", options: [{ value: "female", label: "دختر" }, { value: "male", label: "پسر" }] },
          { key: "birth_date", label: "تاریخ تولد", type: "date" },
          { key: "phone", label: "تلفن" },
          { key: "guardian_phone", label: "تلفن ولی" },
          { key: "class_id", label: "کلاس", type: "select", options: classes },
          { key: "grade_level_id", label: "پایه", type: "select", options: levels },
          { key: "academic_year_id", label: "سال تحصیلی", type: "select", options: years },
          { key: "enrollment_date", label: "تاریخ ثبت‌نام", type: "date" },
        ],
        columns: [
          { key: "full_name", label: "نام" },
          { key: "student_no", label: "شماره دانش‌آموزی" },
          { key: "guardian_phone", label: "تلفن ولی" },
          { key: "class_id", label: "کلاس" },
          { key: "status", label: "وضعیت" },
        ],
        deletable: true,
      },
      teachers: {
        endpoint: "teachers",
        title: "معلمان",
        description: "پرونده معلمان، تخصص و سابقه",
        fields: [
          { key: "full_name", label: "نام و نام خانوادگی", required: true },
          { key: "national_id", label: "کد ملی" },
          { key: "phone", label: "تلفن" },
          { key: "email", label: "ایمیل" },
          { key: "specialization", label: "تخصص" },
          { key: "qualification", label: "مدرک" },
          { key: "hire_date", label: "تاریخ استخدام", type: "date" },
          { key: "base_salary_toman", label: "حقوق پایه (تومان)", type: "number" },
        ],
        columns: [
          { key: "full_name", label: "نام" },
          { key: "specialization", label: "تخصص" },
          { key: "phone", label: "تلفن" },
          { key: "base_salary_toman", label: "حقوق پایه", format: "money" },
        ],
      },
      staff: {
        endpoint: "staff",
        title: "کارکنان",
        fields: [
          { key: "full_name", label: "نام و نام خانوادگی", required: true },
          { key: "position", label: "سمت" },
          { key: "phone", label: "تلفن" },
          { key: "hire_date", label: "تاریخ استخدام", type: "date" },
          { key: "base_salary_toman", label: "حقوق پایه", type: "number" },
        ],
        columns: [
          { key: "full_name", label: "نام" },
          { key: "position", label: "سمت" },
          { key: "phone", label: "تلفن" },
          { key: "base_salary_toman", label: "حقوق پایه", format: "money" },
        ],
      },
      classes: {
        endpoint: "classes",
        title: "کلاس‌ها",
        fields: [
          { key: "title", label: "عنوان کلاس", required: true },
          { key: "grade_level_id", label: "پایه", type: "select", options: levels },
          { key: "academic_year_id", label: "سال تحصیلی", type: "select", options: years },
          { key: "capacity", label: "ظرفیت", type: "number" },
          { key: "homeroom_teacher_id", label: "معلم مسئول", type: "select", options: teachers },
          { key: "room", label: "اتاق" },
        ],
        columns: [
          { key: "title", label: "کلاس" },
          { key: "capacity", label: "ظرفیت" },
          { key: "room", label: "اتاق" },
        ],
      },
      subjects: {
        endpoint: "subjects",
        title: "دروس",
        fields: [
          { key: "title", label: "نام درس", required: true },
          { key: "coefficient", label: "ضریب", type: "number" },
          { key: "grade_level_id", label: "پایه", type: "select", options: levels },
        ],
        columns: [
          { key: "title", label: "درس" },
          { key: "coefficient", label: "ضریب" },
        ],
      },
      "academic-years": {
        endpoint: "academic_years",
        title: "سال تحصیلی",
        fields: [
          { key: "title", label: "عنوان", required: true },
          { key: "start_date", label: "شروع", type: "date" },
          { key: "end_date", label: "پایان", type: "date" },
          { key: "is_current", label: "سال جاری", type: "checkbox" },
        ],
        columns: [
          { key: "title", label: "عنوان" },
          { key: "start_date", label: "شروع", format: "date" },
          { key: "end_date", label: "پایان", format: "date" },
          { key: "is_current", label: "جاری", format: "bool" },
        ],
      },
      discipline: {
        endpoint: "discipline_records",
        title: "انضباط",
        description: "تذکر، تشویق و یادداشت‌های انتظامی",
        fields: [
          { key: "student_id", label: "دانش‌آموز", type: "select", options: students, required: true },
          { key: "type", label: "نوع", type: "select", options: [
            { value: "warning", label: "تذکر" },
            { value: "reward", label: "تشویق" },
            { value: "note", label: "یادداشت" },
          ] },
          { key: "title", label: "عنوان", required: true },
          { key: "description", label: "توضیح", type: "textarea" },
          { key: "record_date", label: "تاریخ", type: "date" },
        ],
        columns: [
          { key: "student_id", label: "دانش‌آموز" },
          { key: "type", label: "نوع" },
          { key: "title", label: "عنوان" },
          { key: "record_date", label: "تاریخ", format: "date" },
        ],
        deletable: true,
      },
      counseling: {
        endpoint: "counseling_records",
        title: "پرونده مشاوره",
        description: "یادداشت‌های محرمانه مشاوره تحصیلی",
        fields: [
          { key: "student_id", label: "دانش‌آموز", type: "select", options: students, required: true },
          { key: "session_date", label: "تاریخ جلسه", type: "date" },
          { key: "notes", label: "یادداشت جلسه", type: "textarea", required: true },
          { key: "summary", label: "خلاصه", type: "textarea" },
          { key: "follow_up", label: "پیگیری" },
        ],
        columns: [
          { key: "student_id", label: "دانش‌آموز" },
          { key: "session_date", label: "تاریخ", format: "date" },
          { key: "summary", label: "خلاصه" },
        ],
      },
      announcements: {
        endpoint: "announcements",
        title: "اطلاعیه‌ها",
        fields: [
          { key: "title", label: "عنوان", required: true },
          { key: "body", label: "متن اطلاعیه", type: "textarea" },
          { key: "audience", label: "مخاطب", type: "select", options: [
            { value: "all", label: "همه" },
            { value: "parents", label: "والدین" },
            { value: "teachers", label: "معلمان" },
          ] },
        ],
        columns: [
          { key: "title", label: "عنوان" },
          { key: "audience", label: "مخاطب" },
          { key: "created_at", label: "تاریخ", format: "date" },
        ],
        deletable: true,
      },
      library: {
        endpoint: "library_books",
        title: "کتابخانه",
        fields: [
          { key: "title", label: "عنوان کتاب", required: true },
          { key: "author", label: "نویسنده" },
          { key: "category", label: "دسته" },
          { key: "isbn", label: "شابک" },
          { key: "copies", label: "تعداد نسخه", type: "number" },
          { key: "available", label: "موجود", type: "number" },
        ],
        columns: [
          { key: "title", label: "کتاب" },
          { key: "author", label: "نویسنده" },
          { key: "category", label: "دسته" },
          { key: "available", label: "موجود" },
        ],
        deletable: true,
      },
      transport: {
        endpoint: "transport_routes",
        title: "سرویس مدرسه",
        fields: [
          { key: "title", label: "نام مسیر", required: true },
          { key: "driver_name", label: "راننده" },
          { key: "driver_phone", label: "تلفن راننده" },
          { key: "vehicle_plate", label: "پلاک خودرو" },
          { key: "capacity", label: "ظرفیت", type: "number" },
          { key: "assigned_count", label: "تعداد دانش‌آموز", type: "number" },
        ],
        columns: [
          { key: "title", label: "مسیر" },
          { key: "driver_name", label: "راننده" },
          { key: "driver_phone", label: "تلفن" },
          { key: "vehicle_plate", label: "پلاک" },
          { key: "assigned_count", label: "دانش‌آموز" },
        ],
        deletable: true,
      },
      users: {
        endpoint: "users",
        title: "کاربران و دسترسی",
        description: "حساب‌های کاربری مدرسه و نقش هر کاربر",
        fields: [
          { key: "full_name", label: "نام و نام خانوادگی", required: true },
          { key: "username", label: "نام کاربری", required: true },
          { key: "password", label: "رمز عبور", type: "password", hint: "برای ویرایش خالی بگذارید" },
          { key: "role", label: "نقش", type: "select", required: true, options: [
            { value: "principal", label: "مدیر مدرسه" },
            { value: "vice_principal", label: "معاون" },
            { value: "finance", label: "مسئول مالی" },
            { value: "teacher", label: "معلم" },
            { value: "student", label: "دانش‌آموز" },
            { value: "parent", label: "والد" },
            { value: "counselor", label: "مشاور" },
          ] },
          { key: "phone", label: "تلفن" },
          { key: "is_active", label: "فعال", type: "checkbox" },
        ],
        columns: [
          { key: "full_name", label: "نام" },
          { key: "username", label: "نام کاربری" },
          { key: "role", label: "نقش" },
          { key: "is_active", label: "فعال", format: "bool" },
        ],
        deletable: true,
      },
      tickets: {
        endpoint: "support_tickets",
        title: "تیکت‌های پشتیبانی",
        fields: [
          { key: "subject", label: "موضوع", required: true },
          { key: "body", label: "توضیح", type: "textarea" },
          { key: "status", label: "وضعیت", type: "select", options: [
            { value: "open", label: "باز" },
            { value: "in_progress", label: "در حال بررسی" },
            { value: "closed", label: "بسته" },
          ] },
          { key: "priority", label: "اولویت", type: "select", options: [
            { value: "low", label: "کم" },
            { value: "normal", label: "عادی" },
            { value: "high", label: "زیاد" },
          ] },
        ],
        columns: [
          { key: "subject", label: "موضوع" },
          { key: "status", label: "وضعیت" },
          { key: "priority", label: "اولویت" },
          { key: "created_at", label: "تاریخ", format: "date" },
        ],
      },
      invoices: {
        endpoint: "invoices",
        title: "صورت‌حساب‌ها",
        fields: [
          { key: "student_id", label: "دانش‌آموز", type: "select", options: students, required: true },
          { key: "title", label: "عنوان", required: true },
          { key: "amount_toman", label: "مبلغ (تومان)", type: "number", required: true },
          { key: "discount_toman", label: "تخفیف (تومان)", type: "number" },
          { key: "due_date", label: "سررسید", type: "date" },
          { key: "academic_year_id", label: "سال تحصیلی", type: "select", options: years },
        ],
        columns: [
          { key: "student_id", label: "دانش‌آموز" },
          { key: "title", label: "عنوان" },
          { key: "amount_toman", label: "مبلغ", format: "money" },
          { key: "paid_toman", label: "پرداخت‌شده", format: "money" },
          { key: "status", label: "وضعیت" },
          { key: "due_date", label: "سررسید", format: "date" },
        ],
      },
      expenses: {
        endpoint: "expenses",
        title: "هزینه‌ها",
        fields: [
          { key: "title", label: "عنوان", required: true },
          { key: "category", label: "دسته" },
          { key: "amount_toman", label: "مبلغ (تومان)", type: "number", required: true },
          { key: "expense_date", label: "تاریخ", type: "date" },
        ],
        columns: [
          { key: "title", label: "عنوان" },
          { key: "category", label: "دسته" },
          { key: "amount_toman", label: "مبلغ", format: "money" },
          { key: "expense_date", label: "تاریخ", format: "date" },
        ],
        deletable: true,
      },
      exams: {
        endpoint: "exams",
        title: "آزمون‌ها",
        fields: [
          { key: "title", label: "عنوان آزمون", required: true },
          { key: "class_id", label: "کلاس", type: "select", options: classes, required: true },
          { key: "subject_id", label: "درس", type: "select", options: subjects },
          { key: "exam_date", label: "تاریخ", type: "date" },
          { key: "duration_min", label: "مدت (دقیقه)", type: "number" },
          { key: "max_score", label: "نمره کل", type: "number" },
          { key: "is_published", label: "منتشر شده", type: "checkbox" },
        ],
        columns: [
          { key: "title", label: "آزمون" },
          { key: "class_id", label: "کلاس" },
          { key: "exam_date", label: "تاریخ", format: "date" },
          { key: "duration_min", label: "مدت" },
          { key: "is_published", label: "منتشر", format: "bool" },
        ],
      },
      homework: {
        endpoint: "homework",
        title: "تکالیف",
        fields: [
          { key: "title", label: "عنوان", required: true },
          { key: "class_id", label: "کلاس", type: "select", options: classes, required: true },
          { key: "subject_id", label: "درس", type: "select", options: subjects },
          { key: "due_date", label: "مهلت تحویل", type: "date" },
          { key: "description", label: "توضیح", type: "textarea" },
        ],
        columns: [
          { key: "title", label: "تکلیف" },
          { key: "class_id", label: "کلاس" },
          { key: "due_date", label: "مهلت", format: "date" },
        ],
      },
      timetable: {
        endpoint: "timetable",
        title: "برنامه هفتگی",
        fields: [
          { key: "class_id", label: "کلاس", type: "select", options: classes, required: true },
          { key: "subject_id", label: "درس", type: "select", options: subjects },
          { key: "teacher_id", label: "معلم", type: "select", options: teachers },
          { key: "day_index", label: "روز هفته (۰=شنبه)", type: "number", required: true },
          { key: "period_index", label: "زنگ", type: "number", required: true },
          { key: "room", label: "اتاق" },
        ],
        columns: [
          { key: "day_index", label: "روز" },
          { key: "period_index", label: "زنگ" },
          { key: "class_id", label: "کلاس" },
          { key: "subject_id", label: "درس" },
        ],
      },
      schools: {
        endpoint: "admin/schools",
        title: "مدیریت مدارس",
        description: "ایجاد مدرسه جدید و فعال یا تعلیق کردن مدرسه",
        fields: [
          { key: "name", label: "نام مدرسه", required: true },
          { key: "code", label: "کد مدرسه", required: true },
          { key: "city", label: "شهر" },
          { key: "address", label: "آدرس" },
          { key: "phone", label: "تلفن" },
          { key: "admin_username", label: "نام کاربری مدیر مدرسه" },
          { key: "admin_password", label: "رمز مدیر مدرسه", type: "password" },
          { key: "is_active", label: "فعال", type: "checkbox" },
        ],
        columns: [
          { key: "name", label: "مدرسه" },
          { key: "code", label: "کد" },
          { key: "city", label: "شهر" },
          { key: "students", label: "دانش‌آموز" },
          { key: "plan_name", label: "پلن" },
          { key: "is_active", label: "فعال", format: "bool" },
        ],
      },
      plans: {
        endpoint: "admin/plans",
        title: "پلن‌های اشتراک",
        fields: [
          { key: "name", label: "نام پلن", required: true },
          { key: "price_toman", label: "قیمت سالانه (تومان)", type: "number" },
          { key: "max_students", label: "سقف دانش‌آموز", type: "number" },
          { key: "max_teachers", label: "سقف معلم", type: "number" },
        ],
        columns: [
          { key: "name", label: "پلن" },
          { key: "price_toman", label: "قیمت سالانه", format: "money" },
          { key: "max_students", label: "حداکثر دانش‌آموز" },
          { key: "max_teachers", label: "حداکثر معلم" },
        ],
      },
      subscriptions: {
        endpoint: "admin/subscriptions",
        title: "اشتراک‌ها",
        fields: [
          { key: "school_id", label: "مدرسه", type: "select", options: schools, required: true },
          { key: "plan_id", label: "پلن", type: "select", options: plans, required: true },
          { key: "ends_at", label: "پایان", type: "date" },
        ],
        columns: [
          { key: "school_name", label: "مدرسه" },
          { key: "plan_name", label: "پلن" },
          { key: "starts_at", label: "شروع", format: "date" },
          { key: "ends_at", label: "پایان", format: "date" },
          { key: "status", label: "وضعیت" },
        ],
      },
      audit: {
        endpoint: "audit_logs",
        title: "گزارش فعالیت‌ها",
        fields: [],
        columns: [
          { key: "created_at", label: "زمان", format: "datetime" },
          { key: "action", label: "عملیات" },
          { key: "entity", label: "موجودیت" },
          { key: "entity_id", label: "شناسه" },
        ],
        canWrite: false,
      },
      schools: {
        endpoint: "admin/schools",
        title: "مدیریت مدارس",
        description: "ایجاد، تعلیق و مدیریت مدارس پلتفرم",
        fields: [
          { key: "name", label: "نام مدرسه", required: true },
          { key: "code", label: "کد مدرسه", required: true },
          { key: "city", label: "شهر" },
          { key: "address", label: "آدرس" },
          { key: "phone", label: "تلفن" },
          { key: "admin_username", label: "نام کاربری مدیر (فقط ایجاد)" },
          { key: "admin_password", label: "رمز مدیر (فقط ایجاد)", type: "password" },
        ],
        columns: [
          { key: "name", label: "مدرسه" },
          { key: "code", label: "کد" },
          { key: "city", label: "شهر" },
          { key: "students", label: "دانش‌آموز" },
          { key: "teachers", label: "معلم" },
          { key: "plan_name", label: "پلن" },
        ],
      },
      plans: {
        endpoint: "admin/plans",
        title: "پلن‌های اشتراک",
        fields: [
          { key: "name", label: "نام پلن", required: true },
          { key: "price_toman", label: "قیمت سالانه (تومان)", type: "number" },
          { key: "max_students", label: "حداکثر دانش‌آموز", type: "number" },
          { key: "max_teachers", label: "حداکثر معلم", type: "number" },
        ],
        columns: [
          { key: "name", label: "پلن" },
          { key: "price_toman", label: "قیمت", format: "money" },
          { key: "max_students", label: "سقف دانش‌آموز" },
          { key: "max_teachers", label: "سقف معلم" },
        ],
      },
      subscriptions: {
        endpoint: "admin/subscriptions",
        title: "اشتراک‌ها",
        fields: [
          { key: "school_id", label: "مدرسه", type: "select", options: schools, required: true },
          { key: "plan_id", label: "پلن", type: "select", options: plans, required: true },
          { key: "ends_at", label: "پایان", type: "date" },
        ],
        columns: [
          { key: "school_name", label: "مدرسه" },
          { key: "plan_name", label: "پلن" },
          { key: "starts_at", label: "شروع", format: "date" },
          { key: "ends_at", label: "پایان", format: "date" },
          { key: "status", label: "وضعیت" },
        ],
      },
    }),
    [classes, students, teachers, years, levels, subjects, schools, plans],
  );
}
