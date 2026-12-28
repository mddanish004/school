import { neon } from "@neondatabase/serverless";
import fs from "node:fs";
import path from "node:path";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required. Run with: node --env-file=.env.local scripts/init-db.mjs");
  process.exit(1);
}
const sql = neon(url);
const dataDir = path.join(process.cwd(), "data");
const read = (name) => JSON.parse(fs.readFileSync(path.join(dataDir, name), "utf8"));

const reset = process.argv.includes("--reset");

const ddl = [
  `CREATE TABLE IF NOT EXISTS settings (
    id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    school_name text NOT NULL DEFAULT 'Kilkari The Education Point',
    logo text NOT NULL DEFAULT '',
    address text NOT NULL DEFAULT '',
    phone text NOT NULL DEFAULT '',
    email text NOT NULL DEFAULT '',
    affiliation_board text NOT NULL DEFAULT 'CBSE',
    udise_code text NOT NULL DEFAULT '',
    current_academic_year text NOT NULL DEFAULT '2026-27',
    academic_year_start_month integer NOT NULL DEFAULT 4,
    whatsapp_country_code text NOT NULL DEFAULT '91',
    language text NOT NULL DEFAULT 'English',
    receipt_prefix text NOT NULL DEFAULT 'REC-',
    receipt_next_number integer NOT NULL DEFAULT 1,
    grade_scale jsonb NOT NULL DEFAULT '[]'::jsonb,
    whatsapp_template_absence text NOT NULL DEFAULT '',
    whatsapp_template_receipt text NOT NULL DEFAULT '',
    whatsapp_template_reminder text NOT NULL DEFAULT '',
    whatsapp_template_announcement text NOT NULL DEFAULT '',
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id text PRIMARY KEY,
    name text NOT NULL,
    email text NOT NULL,
    interested_in text NOT NULL DEFAULT 'Productivity',
    role text NOT NULL DEFAULT 'Admin',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS parents (
    id text PRIMARY KEY,
    name text NOT NULL DEFAULT '',
    phone text NOT NULL DEFAULT '',
    email text NOT NULL DEFAULT '',
    address text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS classes (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    class_level text NOT NULL,
    section text NOT NULL DEFAULT 'A',
    class_teacher text NOT NULL DEFAULT '',
    display_order integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (class_level, section)
  )`,
  `CREATE TABLE IF NOT EXISTS students (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    admission_number text NOT NULL DEFAULT '',
    name text NOT NULL,
    class_name text NOT NULL DEFAULT '',
    section text NOT NULL DEFAULT '',
    roll_no text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'Active',
    father_name text NOT NULL DEFAULT '',
    mother_name text NOT NULL DEFAULT '',
    parent_name text NOT NULL DEFAULT '',
    parent_id text NOT NULL DEFAULT '',
    parent_phone text NOT NULL DEFAULT '',
    secondary_phone text NOT NULL DEFAULT '',
    parent_email text NOT NULL DEFAULT '',
    date_of_birth text NOT NULL DEFAULT '',
    gender text NOT NULL DEFAULT '',
    blood_group text NOT NULL DEFAULT '',
    admission_date text NOT NULL DEFAULT '',
    previous_school text NOT NULL DEFAULT '',
    address text NOT NULL DEFAULT '',
    opening_dues double precision NOT NULL DEFAULT 0,
    monthly_tuition_fee double precision,
    transportation_opt_in text NOT NULL DEFAULT 'No',
    transportation_fee double precision NOT NULL DEFAULT 0,
    academic_year text NOT NULL DEFAULT '2026-27',
    parent_notified text NOT NULL DEFAULT 'No',
    notified_channel text NOT NULL DEFAULT 'WhatsApp',
    notified_date text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS students_class_idx ON students (class_name, section)`,
  `CREATE TABLE IF NOT EXISTS fee_types (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name text NOT NULL,
    class_name text NOT NULL DEFAULT 'All',
    amount double precision NOT NULL DEFAULT 0,
    frequency text NOT NULL DEFAULT 'Monthly',
    due_day integer,
    late_fee_amount double precision NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS fee_ledger (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    student_name text NOT NULL DEFAULT '',
    fee_type_name text NOT NULL DEFAULT '',
    period_label text NOT NULL DEFAULT '',
    amount_due double precision NOT NULL DEFAULT 0,
    amount_paid double precision NOT NULL DEFAULT 0,
    concession_amount double precision NOT NULL DEFAULT 0,
    late_fee double precision NOT NULL DEFAULT 0,
    balance double precision NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'Unpaid',
    due_date text NOT NULL DEFAULT '',
    fee_month text NOT NULL DEFAULT '',
    payment_date text NOT NULL DEFAULT '',
    payment_method text NOT NULL DEFAULT '',
    reference_no text NOT NULL DEFAULT '',
    receipt_no text NOT NULL DEFAULT '',
    collected_by text NOT NULL DEFAULT '',
    concession_reason text NOT NULL DEFAULT '',
    note text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS fee_ledger_student_idx ON fee_ledger (student_id)`,
  `CREATE TABLE IF NOT EXISTS payments (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    receipt_no text NOT NULL UNIQUE,
    student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    student_name text NOT NULL DEFAULT '',
    father_name text NOT NULL DEFAULT '',
    gender text NOT NULL DEFAULT '',
    relation_label text NOT NULL DEFAULT 'S/O or D/O',
    class_name text NOT NULL DEFAULT '',
    section text NOT NULL DEFAULT '',
    address text NOT NULL DEFAULT '',
    admission_number text NOT NULL DEFAULT '',
    roll_no text NOT NULL DEFAULT '',
    parent_phone text NOT NULL DEFAULT '',
    fee_month text NOT NULL DEFAULT '',
    fee_types text NOT NULL DEFAULT 'Fee payment',
    payment_date text NOT NULL DEFAULT '',
    payment_method text NOT NULL DEFAULT 'Cash',
    reference_no text NOT NULL DEFAULT '',
    amount double precision NOT NULL DEFAULT 0,
    concession double precision NOT NULL DEFAULT 0,
    concession_reason text NOT NULL DEFAULT '',
    note text NOT NULL DEFAULT '',
    collected_by text NOT NULL DEFAULT '',
    balance_after double precision NOT NULL DEFAULT 0,
    allocations jsonb NOT NULL DEFAULT '[]'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS payments_student_idx ON payments (student_id)`,
  `CREATE TABLE IF NOT EXISTS attendance (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    attendance_date text NOT NULL,
    status text NOT NULL DEFAULT 'Present',
    marked_by_id text NOT NULL DEFAULT '234615',
    class text NOT NULL DEFAULT '',
    section text NOT NULL DEFAULT '',
    parent_notified text NOT NULL DEFAULT 'No',
    notified_channel text NOT NULL DEFAULT 'WhatsApp',
    notified_date text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (student_id, attendance_date)
  )`,
  `CREATE INDEX IF NOT EXISTS attendance_date_class_idx ON attendance (attendance_date, class, section)`,
  `CREATE TABLE IF NOT EXISTS timetable_slots (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    class_name text NOT NULL,
    section text NOT NULL,
    day text NOT NULL,
    period_number integer NOT NULL,
    start_time text NOT NULL DEFAULT '',
    end_time text NOT NULL DEFAULT '',
    subject text NOT NULL DEFAULT '',
    teacher text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS subjects (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name text NOT NULL UNIQUE
  )`,
  `CREATE TABLE IF NOT EXISTS staff (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name text NOT NULL,
    employee_id text NOT NULL DEFAULT '',
    email text NOT NULL DEFAULT '',
    phone text NOT NULL DEFAULT '',
    department text NOT NULL DEFAULT '',
    subjects text NOT NULL DEFAULT '',
    designation text NOT NULL DEFAULT '',
    qualification text NOT NULL DEFAULT '',
    joining_date text NOT NULL DEFAULT '',
    role text NOT NULL DEFAULT 'Teacher',
    monthly_salary double precision NOT NULL DEFAULT 0,
    opening_balance double precision NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'Active',
    login_invited text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS salary_payments (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    staff_id text NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    staff_name text NOT NULL DEFAULT '',
    role text NOT NULL DEFAULT '',
    month_year text NOT NULL DEFAULT '',
    monthly_salary double precision NOT NULL DEFAULT 0,
    amount_paid double precision NOT NULL DEFAULT 0,
    previous_due double precision NOT NULL DEFAULT 0,
    total_due double precision NOT NULL DEFAULT 0,
    remaining_due double precision NOT NULL DEFAULT 0,
    payment_date text NOT NULL DEFAULT '',
    payment_mode text NOT NULL DEFAULT 'Cash',
    receipt_no text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'Paid',
    remarks text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS salary_payments_staff_idx ON salary_payments (staff_id)`,
  `CREATE TABLE IF NOT EXISTS staff_attendance (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    staff_id text NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    staff_name text NOT NULL DEFAULT '',
    date text NOT NULL,
    status text NOT NULL DEFAULT 'Present',
    remarks text NOT NULL DEFAULT '',
    marked_by text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (staff_id, date)
  )`,
  `CREATE INDEX IF NOT EXISTS staff_attendance_date_idx ON staff_attendance (date)`,
  `CREATE TABLE IF NOT EXISTS announcements (
    id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
    title text NOT NULL,
    date text NOT NULL DEFAULT '',
    message text NOT NULL DEFAULT '',
    audience text NOT NULL DEFAULT 'All School',
    important text NOT NULL DEFAULT 'No',
    posted_by text NOT NULL DEFAULT '',
    sent_to_parents text NOT NULL DEFAULT 'No',
    notified_date text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
];

const tables = [
  "announcements",
  "staff_attendance",
  "salary_payments",
  "staff",
  "subjects",
  "timetable_slots",
  "attendance",
  "payments",
  "fee_ledger",
  "fee_types",
  "students",
  "parents",
  "classes",
  "users",
  "settings",
];

async function main() {
  for (const statement of ddl) {
    await sql.query(statement);
  }
  if (reset) {
    for (const table of tables) {
      await sql.query(`DELETE FROM ${table}`);
    }
  }

  const [{ count: settingsCount }] = await sql`SELECT count(*)::int AS count FROM settings`;
  if (settingsCount === 0) {
    const s = read("settings.json");
    await sql`
      INSERT INTO settings (
        id, school_name, logo, address, phone, email, affiliation_board, udise_code,
        current_academic_year, academic_year_start_month, whatsapp_country_code, language,
        receipt_prefix, receipt_next_number, grade_scale, whatsapp_template_absence,
        whatsapp_template_receipt, whatsapp_template_reminder, whatsapp_template_announcement
      ) VALUES (
        1, ${s.school_name || ""}, ${s.logo_url || ""}, ${s.address || ""}, ${s.phone || ""},
        ${s.email || ""}, ${s.affiliation_board || "CBSE"}, ${s.udise_code || ""},
        ${s.current_academic_year || "2026-27"}, ${Number(s.academic_year_start_month) || 4},
        ${s.whatsapp_country_code || "91"}, ${s.language || "English"}, ${s.receipt_prefix || "REC-"},
        ${Number(s.receipt_next_number) || 1}, ${JSON.stringify(s.grade_scale || [])}::jsonb,
        ${s.whatsapp_template_absence || ""}, ${s.whatsapp_template_receipt || ""},
        ${s.whatsapp_template_reminder || ""}, ${s.whatsapp_template_announcement || ""}
      )
    `;
    console.log("seeded settings");
  }

  const [{ count: userCount }] = await sql`SELECT count(*)::int AS count FROM users`;
  if (userCount === 0) {
    const u = read("user.json");
    await sql`INSERT INTO users (id, name, email, interested_in, role)
      VALUES (${u.id}, ${u.name}, ${u.email}, ${u.interested_in || "Productivity"}, ${u.role || "Admin"})`;
    console.log("seeded user");
  }

  const [{ count: classCount }] = await sql`SELECT count(*)::int AS count FROM classes`;
  if (classCount === 0) {
    for (const c of read("classes.json")) {
      await sql`INSERT INTO classes (id, class_level, section, class_teacher, display_order)
        VALUES (${c.id}, ${c.class_level}, ${c.section}, ${c.class_teacher || ""}, ${Number(c.display_order) || 0})
        ON CONFLICT (id) DO NOTHING`;
    }
    console.log("seeded classes");
  }

  const [{ count: studentCount }] = await sql`SELECT count(*)::int AS count FROM students`;
  if (studentCount === 0) {
    const students = read("students.json");
    for (const s of students) {
      await sql`
        INSERT INTO students (
          id, admission_number, name, class_name, section, roll_no, status, father_name, mother_name,
          parent_name, parent_id, parent_phone, secondary_phone, parent_email, date_of_birth, gender,
          blood_group, admission_date, previous_school, address, opening_dues, monthly_tuition_fee,
          transportation_opt_in, transportation_fee, academic_year, parent_notified, notified_channel,
          notified_date, created_at, updated_at
        ) VALUES (
          ${s.id}, ${s.admission_number || ""}, ${s.name}, ${s.class_name}, ${s.section}, ${s.roll_no || ""},
          ${s.status || "Active"}, ${s.father_name || ""}, ${s.mother_name || ""}, ${s.parent_name || ""},
          ${s.parent_id || ""}, ${s.parent_phone || ""}, ${s.secondary_phone || ""}, ${s.parent_email || ""},
          ${s.date_of_birth || ""}, ${s.gender || ""}, ${s.blood_group || ""}, ${s.admission_date || ""},
          ${s.previous_school || ""}, ${s.address || ""}, ${Number(s.opening_dues) || 0},
          ${s.monthly_tuition_fee === null || s.monthly_tuition_fee === undefined ? null : Number(s.monthly_tuition_fee)},
          ${s.transportation_opt_in || "No"}, ${Number(s.transportation_fee) || 0},
          ${s.academic_year || "2026-27"}, ${s.parent_notified || "No"}, ${s.notified_channel || "WhatsApp"},
          ${s.notified_date || ""}, ${s.created_at || new Date().toISOString()}, ${s.updated_at || new Date().toISOString()}
        ) ON CONFLICT (id) DO NOTHING
      `;
    }
    // Seed one parent record per distinct original parent id.
    const parents = new Map();
    for (const s of students) {
      if (s.parent_id && !parents.has(s.parent_id)) {
        parents.set(s.parent_id, { id: s.parent_id, name: s.parent_name || s.father_name || "", phone: s.parent_phone || "", email: s.parent_email || "", address: s.address || "" });
      }
    }
    for (const p of parents.values()) {
      await sql`INSERT INTO parents (id, name, phone, email, address)
        VALUES (${p.id}, ${p.name}, ${p.phone}, ${p.email}, ${p.address}) ON CONFLICT (id) DO NOTHING`;
    }
    console.log(`seeded ${students.length} students and ${parents.size} parents`);
  }

  const [{ count: ftCount }] = await sql`SELECT count(*)::int AS count FROM fee_types`;
  if (ftCount === 0) {
    for (const f of read("fee-types.json")) {
      await sql`INSERT INTO fee_types (id, name, class_name, amount, frequency, due_day, late_fee_amount)
        VALUES (${f.id}, ${f.name}, ${f.class_name}, ${Number(f.amount) || 0}, ${f.frequency || "Monthly"},
          ${f.due_day === null || f.due_day === undefined ? null : Number(f.due_day)}, ${Number(f.late_fee_amount) || 0})
        ON CONFLICT (id) DO NOTHING`;
    }
    console.log("seeded fee types");
  }

  const [{ count: payCount }] = await sql`SELECT count(*)::int AS count FROM payments`;
  if (payCount === 0) {
    for (const r of read("receipts.json")) {
      await sql`INSERT INTO payments (
        id, receipt_no, student_id, student_name, father_name, gender, relation_label, class_name,
        section, address, admission_number, roll_no, parent_phone, fee_month, fee_types, payment_date,
        payment_method, reference_no, amount, concession, collected_by, balance_after, created_at
      ) VALUES (
        ${r.id}, ${r.receipt_no}, ${r.student_id}, ${r.student_name}, ${r.father_name || ""}, ${r.gender || ""},
        ${r.relation_label || "S/O or D/O"}, ${r.class_name || r.cls || ""}, ${r.section || ""}, ${r.address || ""},
        ${r.admission_number || ""}, ${r.roll_no || ""}, ${r.parent_phone || ""}, ${r.fee_month || ""}, ${"Fee payment"},
        ${r.payment_date || r.date || ""}, ${r.payment_method || r.mode || "Cash"}, ${r.reference_no || r.ref || ""},
        ${Number(r.amount) || 0}, ${Number(r.concession) || 0}, ${r.by || ""}, ${0}, ${r.date || new Date().toISOString()}
      ) ON CONFLICT (id) DO NOTHING
    `;
    }
    console.log("seeded receipts");
  }

  const [{ count: slotCount }] = await sql`SELECT count(*)::int AS count FROM timetable_slots`;
  if (slotCount === 0) {
    for (const s of read("timetable-slots.json")) {
      await sql`INSERT INTO timetable_slots (id, class_name, section, day, period_number, start_time, end_time, subject, teacher)
        VALUES (${s.id}, ${s.class_name}, ${s.section}, ${s.day}, ${Number(s.period_number) || 1}, ${s.start_time || ""}, ${s.end_time || ""}, ${s.subject || ""}, ${s.teacher || ""})
        ON CONFLICT (id) DO NOTHING`;
    }
    for (const name of read("subjects.json")) {
      await sql`INSERT INTO subjects (name) VALUES (${name}) ON CONFLICT (name) DO NOTHING`;
    }
    console.log("seeded timetable");
  }

  const [{ count: staffCount }] = await sql`SELECT count(*)::int AS count FROM staff`;
  if (staffCount === 0) {
    for (const s of read("staff.json")) {
      await sql`INSERT INTO staff (id, name, employee_id, email, phone, department, subjects, designation, qualification, joining_date, role, monthly_salary, opening_balance, status, login_invited)
        VALUES (${s.id}, ${s.name}, ${s.employee_id || ""}, ${s.email || ""}, ${s.phone || ""}, ${s.department || ""}, ${s.subjects || ""}, ${s.designation || ""}, ${s.qualification || ""}, ${s.joining_date || ""}, ${s.role || "Teacher"}, ${Number(s.monthly_salary) || 0}, ${Number(s.opening_balance) || 0}, ${s.status || "Active"}, ${s.login_invited || ""})
        ON CONFLICT (id) DO NOTHING`;
    }
    for (const p of read("staff-payments.json")) {
      await sql`INSERT INTO salary_payments (id, staff_id, staff_name, role, month_year, monthly_salary, amount_paid, previous_due, total_due, remaining_due, payment_date, payment_mode, receipt_no, status, remarks, created_at)
        VALUES (${p.id}, ${p.staff_id}, ${p.staff_name}, ${p.role || ""}, ${p.month_year || ""}, ${Number(p.monthly_salary) || 0}, ${Number(p.amount_paid) || 0}, ${Number(p.previous_due) || 0}, ${Number(p.total_due) || 0}, ${Number(p.remaining_due) || 0}, ${p.payment_date || ""}, ${p.payment_mode || "Cash"}, ${p.receipt_no || ""}, ${p.status || "Paid"}, ${p.remarks || ""}, ${p.created_at || new Date().toISOString()})
        ON CONFLICT (id) DO NOTHING`;
    }
    console.log("seeded staff and salary payments");
  }

  console.log("Database ready.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
