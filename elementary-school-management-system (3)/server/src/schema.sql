-- Smart School ERP schema (multi-tenant, school_id scoped)

CREATE TABLE IF NOT EXISTS schools (
  id serial PRIMARY KEY,
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  city text,
  address text,
  phone text,
  email text,
  logo_url text,
  is_active boolean DEFAULT true,
  features jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  school_id integer REFERENCES schools(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  username text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL,
  phone text,
  email text,
  avatar_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS role_permissions (
  id serial PRIMARY KEY,
  school_id integer REFERENCES schools(id) ON DELETE CASCADE,
  role text NOT NULL,
  permission text NOT NULL,
  allowed boolean NOT NULL DEFAULT true,
  UNIQUE (school_id, role, permission)
);

CREATE TABLE IF NOT EXISTS subscription_plans (
  id serial PRIMARY KEY,
  name text NOT NULL,
  price_toman bigint NOT NULL DEFAULT 0,
  max_students integer NOT NULL DEFAULT 100,
  max_teachers integer NOT NULL DEFAULT 20,
  max_storage_mb integer NOT NULL DEFAULT 1024,
  features jsonb NOT NULL DEFAULT '[]',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  plan_id integer REFERENCES subscription_plans(id),
  starts_at date NOT NULL,
  ends_at date NOT NULL,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS academic_years (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title text NOT NULL,
  start_date date,
  end_date date,
  is_current boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS grade_levels (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title text NOT NULL,
  level integer NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS teachers (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id integer REFERENCES users(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  national_id text,
  phone text,
  email text,
  specialization text,
  qualification text,
  hire_date date,
  base_salary_toman bigint NOT NULL DEFAULT 0,
  photo_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS class_rooms (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  grade_level_id integer REFERENCES grade_levels(id),
  academic_year_id integer REFERENCES academic_years(id),
  title text NOT NULL,
  capacity integer NOT NULL DEFAULT 30,
  homeroom_teacher_id integer REFERENCES teachers(id) ON DELETE SET NULL,
  room text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subjects (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  grade_level_id integer REFERENCES grade_levels(id),
  title text NOT NULL,
  coefficient numeric(4,1) NOT NULL DEFAULT 1,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS students (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id integer REFERENCES users(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  national_id text,
  student_no text,
  gender text,
  birth_date date,
  phone text,
  address text,
  photo_url text,
  class_id integer REFERENCES class_rooms(id) ON DELETE SET NULL,
  grade_level_id integer REFERENCES grade_levels(id),
  academic_year_id integer REFERENCES academic_years(id),
  enrollment_date date,
  status text NOT NULL DEFAULT 'active',
  guardian_phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS student_parents (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id integer NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  parent_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  relation text NOT NULL DEFAULT 'parent',
  UNIQUE (student_id, parent_user_id)
);

CREATE TABLE IF NOT EXISTS staff (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  position text,
  phone text,
  national_id text,
  hire_date date,
  base_salary_toman bigint NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS attendance (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id integer NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_id integer REFERENCES class_rooms(id) ON DELETE SET NULL,
  date date NOT NULL,
  period integer,
  status text NOT NULL,
  note text,
  recorded_by integer REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, date, period)
);

CREATE TABLE IF NOT EXISTS grades (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id integer NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  subject_id integer REFERENCES subjects(id) ON DELETE CASCADE,
  class_id integer REFERENCES class_rooms(id) ON DELETE SET NULL,
  academic_year_id integer REFERENCES academic_years(id),
  term text NOT NULL DEFAULT 'term1',
  kind text NOT NULL DEFAULT 'continuous',
  score numeric(5,2) NOT NULL,
  max_score numeric(5,2) NOT NULL DEFAULT 20,
  teacher_id integer REFERENCES teachers(id) ON DELETE SET NULL,
  comment text,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exams (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id integer REFERENCES class_rooms(id) ON DELETE CASCADE,
  subject_id integer REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id integer REFERENCES teachers(id) ON DELETE SET NULL,
  title text NOT NULL,
  exam_date date,
  duration_min integer NOT NULL DEFAULT 60,
  max_score numeric(5,2) NOT NULL DEFAULT 20,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS exam_questions (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  exam_id integer NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'multiple',
  text text NOT NULL,
  options jsonb DEFAULT '[]',
  correct_index integer,
  points numeric(5,2) NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS exam_submissions (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  exam_id integer NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  student_id integer NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '{}',
  score numeric(5,2),
  status text NOT NULL DEFAULT 'submitted',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (exam_id, student_id)
);

CREATE TABLE IF NOT EXISTS homework (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id integer REFERENCES class_rooms(id) ON DELETE CASCADE,
  subject_id integer REFERENCES subjects(id) ON DELETE SET NULL,
  teacher_id integer REFERENCES teachers(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  due_date text,
  attachment_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS homework_submissions (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  homework_id integer NOT NULL REFERENCES homework(id) ON DELETE CASCADE,
  student_id integer NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  content text,
  attachment_url text,
  score numeric,
  feedback text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (homework_id, student_id)
);

CREATE TABLE IF NOT EXISTS timetable (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  class_id integer REFERENCES class_rooms(id) ON DELETE CASCADE,
  subject_id integer REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id integer REFERENCES teachers(id) ON DELETE SET NULL,
  day_index integer NOT NULL,
  period_index integer NOT NULL,
  start_time text,
  end_time text,
  room text
);

CREATE TABLE IF NOT EXISTS tuition_plans (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  academic_year_id integer REFERENCES academic_years(id),
  grade_level_id integer REFERENCES grade_levels(id),
  title text NOT NULL,
  amount_toman bigint NOT NULL DEFAULT 0,
  installments integer NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS invoices (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id integer NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  academic_year_id integer REFERENCES academic_years(id),
  title text NOT NULL,
  amount_toman bigint NOT NULL DEFAULT 0,
  discount_toman bigint NOT NULL DEFAULT 0,
  paid_toman bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'unpaid',
  due_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payments (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  invoice_id integer REFERENCES invoices(id),
  student_id integer REFERENCES students(id) ON DELETE SET NULL,
  amount_toman bigint NOT NULL,
  method text NOT NULL DEFAULT 'cash',
  reference text,
  status text NOT NULL DEFAULT 'verified',
  paid_at timestamptz NOT NULL DEFAULT now(),
  recorded_by integer REFERENCES users(id) ON DELETE SET NULL,
  receipt_no text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expenses (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'other',
  title text NOT NULL,
  amount_toman bigint NOT NULL,
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  recorded_by integer REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS discipline_records (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id integer NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'warning',
  title text NOT NULL,
  description text,
  record_date date,
  recorded_by integer REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS counseling_records (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id integer NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  counselor_id integer REFERENCES users(id) ON DELETE SET NULL,
  session_date date,
  notes text,
  follow_up text,
  is_confidential boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS announcements (
  id serial PRIMARY KEY,
  school_id integer REFERENCES schools(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  audience text NOT NULL DEFAULT 'all',
  created_by integer REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id serial PRIMARY KEY,
  school_id integer REFERENCES schools(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  kind text NOT NULL DEFAULT 'system',
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id serial PRIMARY KEY,
  school_id integer REFERENCES schools(id) ON DELETE CASCADE,
  sender_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject text,
  body text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS discipline_records (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id integer NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'note',
  title text NOT NULL,
  description text,
  record_date date NOT NULL DEFAULT CURRENT_DATE,
  recorded_by integer REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id serial PRIMARY KEY,
  school_id integer REFERENCES schools(id) ON DELETE CASCADE,
  subject text NOT NULL,
  body text,
  status text NOT NULL DEFAULT 'open',
  priority text NOT NULL DEFAULT 'normal',
  created_by integer REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS library_books (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title text NOT NULL,
  author text,
  category text,
  isbn text,
  copies integer NOT NULL DEFAULT 1,
  available integer NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS book_loans (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  book_id integer REFERENCES library_books(id) ON DELETE CASCADE,
  student_id integer REFERENCES students(id) ON DELETE CASCADE,
  loan_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  return_date date,
  status text NOT NULL DEFAULT 'borrowed'
);

CREATE TABLE IF NOT EXISTS transport_routes (
  id serial PRIMARY KEY,
  school_id integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title text NOT NULL,
  driver_name text,
  driver_phone text,
  vehicle_plate text,
  capacity integer NOT NULL DEFAULT 20,
  assigned_count integer NOT NULL DEFAULT 0,
  notes text
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id serial PRIMARY KEY,
  school_id integer REFERENCES schools(id) ON DELETE SET NULL,
  user_id integer REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text,
  entity_id text,
  meta jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_students_school ON students(school_id);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance(student_id, date);
CREATE INDEX IF NOT EXISTS idx_grades_student ON grades(student_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_audit_school ON audit_logs(school_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS notifications (
  id serial PRIMARY KEY,
  school_id integer REFERENCES schools(id) ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  kind text NOT NULL DEFAULT 'info',
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id serial PRIMARY KEY,
  school_id integer REFERENCES schools(id) ON DELETE CASCADE,
  sender_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject text,
  body text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
