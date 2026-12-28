import { sql, num, str } from "./db";
import {
  computeStudentFinancials,
  dashboardPendingStaffDues,
  buildFeeReport,
} from "./finance";
import { currentMonthISO, todayISO } from "./format";
import type {
  Announcement,
  AttendanceRecord,
  ClassRow,
  FeeLedgerRow,
  FeeType,
  Payment,
  Settings,
  Staff,
  StaffAttendanceRecord,
  StaffPayment,
  Student,
  StudentFinancial,
  TimetableSlot,
  UserProfile,
} from "./types";

function toIso(v: unknown): string {
  if (!v) return "";
  if (v instanceof Date) return v.toISOString();
  const s = String(v);
  return s;
}

function mapSettings(r: Record<string, unknown>): Settings {
  let grades: Settings["grade_scale"] = [];
  if (Array.isArray(r.grade_scale)) grades = r.grade_scale as Settings["grade_scale"];
  else if (typeof r.grade_scale === "string") {
    try {
      grades = JSON.parse(r.grade_scale);
    } catch {
      grades = [];
    }
  }
  return {
    id: 1,
    school_name: str(r.school_name, "Kilkari The Education Point"),
    logo: str(r.logo, ""),
    address: str(r.address, ""),
    phone: str(r.phone, ""),
    email: str(r.email, ""),
    affiliation_board: str(r.affiliation_board, "CBSE"),
    udise_code: str(r.udise_code, ""),
    current_academic_year: str(r.current_academic_year, "2026-27"),
    academic_year_start_month: num(r.academic_year_start_month, 4),
    whatsapp_country_code: str(r.whatsapp_country_code, "91"),
    language: str(r.language, "English"),
    receipt_prefix: str(r.receipt_prefix, "REC-"),
    receipt_next_number: num(r.receipt_next_number, 1),
    grade_scale: grades,
    whatsapp_template_absence: str(r.whatsapp_template_absence, ""),
    whatsapp_template_receipt: str(r.whatsapp_template_receipt, ""),
    whatsapp_template_reminder: str(r.whatsapp_template_reminder, ""),
    whatsapp_template_announcement: str(r.whatsapp_template_announcement, ""),
  };
}

function defaultSettings(): Settings {
  return {
    id: 1,
    school_name: "Kilkari The Education Point",
    logo: "/logo.svg",
    address: "Bhutane, Muzaffarpur, Bihar",
    phone: "9354365087",
    email: "",
    affiliation_board: "CBSE",
    udise_code: "",
    current_academic_year: "2026-27",
    academic_year_start_month: 4,
    whatsapp_country_code: "91",
    language: "English",
    receipt_prefix: "REC-",
    receipt_next_number: 1,
    grade_scale: [
      { label: "A1", min: 91 },
      { label: "A2", min: 81 },
      { label: "B1", min: 71 },
      { label: "B2", min: 61 },
      { label: "C1", min: 51 },
    ],
    whatsapp_template_absence: "",
    whatsapp_template_receipt: "",
    whatsapp_template_reminder: "",
    whatsapp_template_announcement: "",
  };
}

function mapStudent(r: Record<string, unknown>): Student {
  return {
    id: str(r.id),
    admission_number: str(r.admission_number),
    name: str(r.name),
    class_name: str(r.class_name),
    section: str(r.section),
    roll_no: str(r.roll_no),
    status: str(r.status, "Active"),
    father_name: str(r.father_name),
    mother_name: str(r.mother_name),
    parent_name: str(r.parent_name),
    parent_id: str(r.parent_id),
    parent_phone: str(r.parent_phone),
    secondary_phone: str(r.secondary_phone),
    parent_email: str(r.parent_email),
    date_of_birth: str(r.date_of_birth),
    gender: str(r.gender),
    blood_group: str(r.blood_group),
    admission_date: str(r.admission_date),
    previous_school: str(r.previous_school),
    address: str(r.address),
    opening_dues: num(r.opening_dues),
    monthly_tuition_fee:
      r.monthly_tuition_fee === null || r.monthly_tuition_fee === undefined
        ? null
        : num(r.monthly_tuition_fee),
    transportation_opt_in: str(r.transportation_opt_in, "No"),
    transportation_fee: num(r.transportation_fee),
    academic_year: str(r.academic_year, "2026-27"),
    parent_notified: str(r.parent_notified, "No"),
    notified_channel: str(r.notified_channel, "WhatsApp"),
    notified_date: str(r.notified_date),
    created_at: toIso(r.created_at),
    updated_at: toIso(r.updated_at),
  };
}

function mapPayment(r: Record<string, unknown>): Payment {
  let allocations: Payment["allocations"] = [];
  if (Array.isArray(r.allocations)) allocations = r.allocations as Payment["allocations"];
  else if (typeof r.allocations === "string") {
    try {
      allocations = JSON.parse(r.allocations);
    } catch {
      allocations = [];
    }
  }
  return {
    id: str(r.id),
    receipt_no: str(r.receipt_no),
    student_id: str(r.student_id),
    student_name: str(r.student_name),
    father_name: str(r.father_name),
    gender: str(r.gender),
    relation_label: str(r.relation_label, "S/O or D/O"),
    class_name: str(r.class_name),
    section: str(r.section),
    address: str(r.address),
    admission_number: str(r.admission_number),
    roll_no: str(r.roll_no),
    parent_phone: str(r.parent_phone),
    fee_month: str(r.fee_month),
    fee_types: str(r.fee_types, "Fee payment"),
    payment_date: str(r.payment_date),
    payment_method: str(r.payment_method, "Cash"),
    reference_no: str(r.reference_no),
    amount: num(r.amount),
    concession: num(r.concession),
    concession_reason: str(r.concession_reason),
    note: str(r.note),
    collected_by: str(r.collected_by),
    balance_after: num(r.balance_after),
    allocations,
    created_at: toIso(r.created_at),
  };
}

function mapFeeLedger(r: Record<string, unknown>): FeeLedgerRow {
  return {
    id: str(r.id),
    student_id: str(r.student_id),
    student_name: str(r.student_name),
    fee_type_name: str(r.fee_type_name),
    period_label: str(r.period_label),
    amount_due: num(r.amount_due),
    amount_paid: num(r.amount_paid),
    concession_amount: num(r.concession_amount),
    late_fee: num(r.late_fee),
    balance: num(r.balance),
    status: str(r.status, "Unpaid"),
    due_date: str(r.due_date),
    fee_month: str(r.fee_month),
    payment_date: str(r.payment_date),
    payment_method: str(r.payment_method),
    reference_no: str(r.reference_no),
    receipt_no: str(r.receipt_no),
    collected_by: str(r.collected_by),
    concession_reason: str(r.concession_reason),
    note: str(r.note),
    created_at: toIso(r.created_at),
  };
}

function mapFeeType(r: Record<string, unknown>): FeeType {
  return {
    id: str(r.id),
    name: str(r.name),
    class_name: str(r.class_name, "All"),
    amount: num(r.amount),
    frequency: str(r.frequency, "Monthly"),
    due_day:
      r.due_day === null || r.due_day === undefined ? null : num(r.due_day),
    late_fee_amount: num(r.late_fee_amount),
  };
}

function mapClass(r: Record<string, unknown>): ClassRow {
  return {
    id: str(r.id),
    class_level: str(r.class_level),
    section: str(r.section),
    class_teacher: str(r.class_teacher),
    display_order: num(r.display_order),
    student_count: r.student_count === undefined ? undefined : num(r.student_count),
  };
}

function mapStaff(r: Record<string, unknown>): Staff {
  return {
    id: str(r.id),
    name: str(r.name),
    employee_id: str(r.employee_id),
    email: str(r.email),
    phone: str(r.phone),
    department: str(r.department),
    subjects: str(r.subjects),
    designation: str(r.designation),
    qualification: str(r.qualification),
    joining_date: str(r.joining_date),
    role: str(r.role, "Teacher"),
    monthly_salary: num(r.monthly_salary),
    opening_balance: num(r.opening_balance),
    status: str(r.status, "Active"),
    login_invited: str(r.login_invited),
    created_at: toIso(r.created_at),
  };
}

function mapStaffPayment(r: Record<string, unknown>): StaffPayment {
  return {
    id: str(r.id),
    staff_id: str(r.staff_id),
    staff_name: str(r.staff_name),
    role: str(r.role),
    month_year: str(r.month_year),
    monthly_salary: num(r.monthly_salary),
    amount_paid: num(r.amount_paid),
    previous_due: num(r.previous_due),
    total_due: num(r.total_due),
    remaining_due: num(r.remaining_due),
    payment_date: str(r.payment_date),
    payment_mode: str(r.payment_mode, "Cash"),
    receipt_no: str(r.receipt_no),
    status: str(r.status, "Paid"),
    remarks: str(r.remarks),
    created_at: toIso(r.created_at),
  };
}

function mapStaffAttendance(
  r: Record<string, unknown>
): StaffAttendanceRecord {
  return {
    id: str(r.id),
    staff_id: str(r.staff_id),
    staff_name: str(r.staff_name),
    date: str(r.date),
    status: str(r.status, "Present"),
    remarks: str(r.remarks),
    marked_by: str(r.marked_by),
    created_at: toIso(r.created_at),
  };
}

function mapAttendance(r: Record<string, unknown>): AttendanceRecord {
  return {
    id: str(r.id),
    student_id: str(r.student_id),
    attendance_date: str(r.attendance_date),
    status: str(r.status, "Present"),
    class: str(r.class),
    section: str(r.section),
    parent_notified: str(r.parent_notified, "No"),
    notified_channel: str(r.notified_channel, "WhatsApp"),
    notified_date: str(r.notified_date),
  };
}

function mapSlot(r: Record<string, unknown>): TimetableSlot {
  return {
    id: str(r.id),
    class_name: str(r.class_name),
    section: str(r.section),
    day: str(r.day),
    period_number: num(r.period_number),
    start_time: str(r.start_time),
    end_time: str(r.end_time),
    subject: str(r.subject),
    teacher: str(r.teacher),
  };
}

function mapAnnouncement(r: Record<string, unknown>): Announcement {
  return {
    id: str(r.id),
    title: str(r.title),
    date: str(r.date),
    message: str(r.message),
    audience: str(r.audience),
    important: str(r.important, "No"),
    posted_by: str(r.posted_by),
    sent_to_parents: str(r.sent_to_parents, "No"),
    notified_date: str(r.notified_date),
    created_at: toIso(r.created_at),
  };
}

export function receiptSequence(receiptNo: string): number {
  const m = String(receiptNo || "").match(/(\d+)\s*$/);
  return m ? Number(m[1]) : 0;
}

export async function getSettings(): Promise<Settings> {
  try {
    const rows = await sql`SELECT * FROM settings WHERE id = 1`;
    if (!rows.length) return defaultSettings();
    return mapSettings(rows[0] as Record<string, unknown>);
  } catch {
    return defaultSettings();
  }
}

export async function getStudents(): Promise<Student[]> {
  const rows = await sql`
    SELECT * FROM students
    ORDER BY
      CASE WHEN admission_number ~ '^[0-9]+$' THEN admission_number::int ELSE 999999 END,
      admission_number,
      created_at
  `;
  return rows.map((r) => mapStudent(r as Record<string, unknown>));
}

export async function getFeeLedger(): Promise<FeeLedgerRow[]> {
  const rows = await sql`SELECT * FROM fee_ledger ORDER BY created_at, id`;
  return rows.map((r) => mapFeeLedger(r as Record<string, unknown>));
}

export async function getPayments(): Promise<Payment[]> {
  const rows = await sql`SELECT * FROM payments`;
  return rows
    .map((r) => mapPayment(r as Record<string, unknown>))
    .sort((a, b) => {
      const d = String(b.payment_date).localeCompare(String(a.payment_date));
      if (d !== 0) return d;
      return receiptSequence(b.receipt_no) - receiptSequence(a.receipt_no);
    });
}

export async function getFeeTypes(): Promise<FeeType[]> {
  const rows = await sql`SELECT * FROM fee_types ORDER BY created_at, id`;
  return rows.map((r) => mapFeeType(r as Record<string, unknown>));
}

export async function getClasses(): Promise<ClassRow[]> {
  const rows = await sql`SELECT * FROM classes ORDER BY display_order, created_at, class_level, section`;
  return rows.map((r) => mapClass(r as Record<string, unknown>));
}

export async function getStaff(): Promise<Staff[]> {
  const rows = await sql`SELECT * FROM staff ORDER BY lower(name), name`;
  return rows.map((r) => mapStaff(r as Record<string, unknown>));
}

export async function getStaffAttendance(): Promise<StaffAttendanceRecord[]> {
  const rows = await sql`
    SELECT * FROM staff_attendance ORDER BY date DESC, created_at DESC
  `;
  return rows.map((r) => mapStaffAttendance(r as Record<string, unknown>));
}

export async function getStaffPayments(): Promise<StaffPayment[]> {
  const rows = await sql`SELECT * FROM salary_payments`;
  return rows
    .map((r) => mapStaffPayment(r as Record<string, unknown>))
    .sort((a, b) => {
      const pd = String(b.payment_date).localeCompare(String(a.payment_date));
      if (pd !== 0) return pd;
      return String(b.created_at || "").localeCompare(String(a.created_at || ""));
    });
}

export async function getTimetableSlots(): Promise<TimetableSlot[]> {
  const rows = await sql`SELECT * FROM timetable_slots ORDER BY period_number, created_at`;
  return rows.map((r) => mapSlot(r as Record<string, unknown>));
}

export async function getSubjects(): Promise<string[]> {
  const rows = await sql`SELECT name FROM subjects ORDER BY name`;
  return rows.map((r) => str((r as Record<string, unknown>).name));
}

export async function getAnnouncements(): Promise<Announcement[]> {
  const rows = await sql`SELECT * FROM announcements ORDER BY date DESC, created_at DESC`;
  return rows.map((r) => mapAnnouncement(r as Record<string, unknown>));
}

export async function getProfile(): Promise<UserProfile> {
  try {
    const rows = await sql`SELECT * FROM users ORDER BY created_at LIMIT 1`;
    if (!rows.length) {
      return {
        id: "234615",
        name: "Md.Danish Ansari",
        email: "mddanishansaridmhss@gmail.com",
        interested_in: "Productivity",
        role: "Admin",
      };
    }
    const r = rows[0] as Record<string, unknown>;
    return {
      id: str(r.id),
      name: str(r.name),
      email: str(r.email),
      interested_in: str(r.interested_in, "Productivity"),
      role: str(r.role, "Admin"),
    };
  } catch {
    return {
      id: "234615",
      name: "Md.Danish Ansari",
      email: "mddanishansaridmhss@gmail.com",
      interested_in: "Productivity",
      role: "Admin",
    };
  }
}

export async function getAttendanceRecords(
  date?: string,
  className?: string,
  section?: string
): Promise<AttendanceRecord[]> {
  if (date) {
    const rows = await sql`SELECT * FROM attendance WHERE attendance_date = ${date}`;
    return rows.map((r) => mapAttendance(r as Record<string, unknown>));
  }
  const rows = await sql`SELECT * FROM attendance`;
  return rows.map((r) => mapAttendance(r as Record<string, unknown>));
}

export async function getStudentFinancials(): Promise<{
  settings: Settings;
  students: Student[];
  ledger: FeeLedgerRow[];
  payments: Payment[];
  financials: StudentFinancial[];
}> {
  const [settings, students, ledger, payments] = await Promise.all([
    getSettings(),
    getStudents(),
    getFeeLedger(),
    getPayments(),
  ]);
  const financials = computeStudentFinancials(students, ledger, payments);
  return { settings, students, ledger, payments, financials };
}

export async function getDashboardData() {
  const [settings, students, ledger, payments, staff, staffPayments] =
    await Promise.all([
      getSettings(),
      getStudents(),
      getFeeLedger(),
      getPayments(),
      getStaff(),
      getStaffPayments(),
    ]);
  const financials = computeStudentFinancials(students, ledger, payments);
  const totalDue = financials.reduce((s, x) => s + x.total_due, 0);
  const currentMonth = currentMonthISO();
  const collectedThisMonth = payments
    .filter((p) => p.payment_date.startsWith(currentMonth))
    .reduce((s, p) => s + p.amount, 0);
  const monthName = new Date(
    Number(currentMonth.slice(0, 4)),
    Number(currentMonth.slice(5, 7)) - 1,
    1
  ).toLocaleString("en-IN", { month: "long" });
  const recentReceipts = payments.slice(0, 5);
  const activeStaff = staff.filter((s) => s.status === "Active");
  const pendingDues = dashboardPendingStaffDues(staff, staffPayments);
  return {
    settings,
    financials,
    totalStudents: students.length,
    totalStaff: staff.length,
    activeStaffCount: activeStaff.length,
    totalDue,
    collectedThisMonth,
    monthName,
    recentReceipts,
    pendingDues,
  };
}

export async function getStudentDirectoryData() {
  const { settings, financials } = await getStudentFinancials();
  const month = currentMonthISO();
  const attendanceRows = await sql`
    SELECT student_id, status FROM attendance WHERE attendance_date LIKE ${month + "%"}
  `;
  const attMap = new Map<string, { marked: number; present: number }>();
  for (const r of attendanceRows) {
    const row = r as Record<string, unknown>;
    const sid = str(row.student_id);
    const cur = attMap.get(sid) || { marked: 0, present: 0 };
    cur.marked += 1;
    if (row.status === "Present" || row.status === "Late") cur.present += 1;
    attMap.set(sid, cur);
  }
  const attendancePct: Record<string, number | null> = {};
  for (const s of financials) {
    const a = attMap.get(s.id);
    attendancePct[s.id] = a && a.marked
      ? Math.round((a.present * 1000) / a.marked) / 10
      : null;
  }
  return { settings, financials, attendancePct };
}

export async function getStudentDetailData(id: string) {
  const [settings, studentRows, ledgerRows, paymentRows, attendanceRows] =
    await Promise.all([
      getSettings(),
      sql`SELECT * FROM students WHERE id = ${id}`,
      sql`SELECT * FROM fee_ledger WHERE student_id = ${id} ORDER BY due_date, created_at`,
      sql`SELECT * FROM payments WHERE student_id = ${id} ORDER BY payment_date DESC, receipt_no DESC`,
      sql`SELECT * FROM attendance WHERE student_id = ${id} ORDER BY attendance_date`,
    ]);
  if (!studentRows.length) return null;
  const student = mapStudent(studentRows[0] as Record<string, unknown>);
  const ledger = ledgerRows.map((r) => mapFeeLedger(r as Record<string, unknown>));
  const payments = paymentRows.map((r) => mapPayment(r as Record<string, unknown>));
  const attendance = attendanceRows.map((r) =>
    mapAttendance(r as Record<string, unknown>)
  );
  const slots = await sql`
    SELECT * FROM timetable_slots
    WHERE class_name = ${student.class_name} AND section = ${student.section}
    ORDER BY period_number, created_at
  `;
  const [financial] = computeStudentFinancials([student], ledger, payments);
  return {
    settings,
    student,
    financial,
    ledger,
    payments,
    attendance,
    slots: slots.map((r) => mapSlot(r as Record<string, unknown>)),
  };
}

export async function getFeeManagementData() {
  const [settings, students, ledger, payments, feeTypes] = await Promise.all([
    getSettings(),
    getStudents(),
    getFeeLedger(),
    getPayments(),
    getFeeTypes(),
  ]);
  const financials = computeStudentFinancials(students, ledger, payments);
  const report = buildFeeReport(financials, payments, ledger);
  return { settings, financials, ledger, payments, feeTypes, report };
}

export async function getClassesData() {
  const [settings, students, classes, staff] = await Promise.all([
    getSettings(),
    getStudents(),
    getClasses(),
    getStaff(),
  ]);
  const counts = new Map<string, number>();
  for (const s of students) {
    if (s.status !== "Active") continue;
    const key = `${s.class_name}|${s.section}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const classesWithCounts = classes.map((c) => ({
    ...c,
    student_count: counts.get(`${c.class_level}|${c.section}`) || 0,
  }));
  const teachers = staff.map((s) => s.name).sort();
  return {
    settings,
    classes: classesWithCounts,
    students: students.map((s) => ({
      id: s.id,
      name: s.name,
      roll_no: s.roll_no,
      class_name: s.class_name,
      section: s.section,
      status: s.status,
    })),
    teachers,
  };
}

export async function getTimetableData() {
  const [settings, slots, classes, staff, subjects] = await Promise.all([
    getSettings(),
    getTimetableSlots(),
    getClasses(),
    getStaff(),
    getSubjects(),
  ]);
  const teachers = staff
    .filter((s) => s.role === "Teacher" || s.role === "Admin")
    .map((s) => s.name)
    .sort();
  const classLevels: string[] = [];
  for (const c of classes) {
    if (!classLevels.includes(c.class_level)) classLevels.push(c.class_level);
  }
  return {
    settings,
    slots,
    classes: classes.map((c) => ({ class_level: c.class_level, section: c.section })),
    classLevels,
    teachers,
    subjects,
  };
}

export async function getTeamData() {
  const [settings, staff, payments, staffAttendance] = await Promise.all([
    getSettings(),
    getStaff(),
    getStaffPayments(),
    getStaffAttendance(),
  ]);
  return { settings, staff, payments, staffAttendance };
}

export async function getCommunicationsData() {
  const [settings, students, announcements] = await Promise.all([
    getSettings(),
    getStudents(),
    getAnnouncements(),
  ]);
  const parents = students
    .filter((s) => s.status === "Active")
    .map((s) => ({
      id: s.id,
      name: s.name,
      cls: s.class_name,
      sec: s.section,
      phone: s.parent_phone,
      parent: s.father_name || s.parent_name || "",
    }))
    .sort((a, b) => {
      const c = String(a.cls).localeCompare(String(b.cls));
      if (c !== 0) return c;
      return String(a.name).localeCompare(String(b.name));
    });
  return { settings, parents, announcements };
}

export async function getAttendanceData(
  date: string,
  className: string,
  section: string
) {
  const [settings, students, classes] = await Promise.all([
    getSettings(),
    getStudents(),
    getClasses(),
  ]);
  let records: AttendanceRecord[] = [];
  if (className && section) {
    const rows = await sql`
      SELECT * FROM attendance
      WHERE attendance_date = ${date} AND class = ${className} AND section = ${section}
    `;
    records = rows.map((r) => mapAttendance(r as Record<string, unknown>));
  }
  const recordByStudent = new Map(records.map((r) => [r.student_id, r]));
  const roster = students
    .filter(
      (s) =>
        className &&
        section &&
        s.class_name === className &&
        s.section === section
    )
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => {
      const rec = recordByStudent.get(s.id);
      return {
        id: s.id,
        name: s.name,
        roll_no: s.roll_no,
        parent_phone: s.parent_phone,
        attendance_id: rec ? rec.id : null,
        status: rec ? rec.status : "Present",
        parent_notified: rec ? rec.parent_notified : "No",
      };
    });
  const classLevels: string[] = [];
  for (const c of classes) {
    if (!classLevels.includes(c.class_level)) classLevels.push(c.class_level);
  }
  return { settings, roster, classLevels, date, className, section };
}

export async function getImportContext() {
  const [settings, classes, students] = await Promise.all([
    getSettings(),
    getClasses(),
    getStudents(),
  ]);
  return {
    settings,
    classKeys: classes.map((c) => `${c.class_level}|${c.section}`),
    existingAdmissions: students.map((s) => s.admission_number).filter(Boolean),
    classes: classes.map((c) => ({ class_level: c.class_level, section: c.section })),
  };
}

export async function getAllStudentsForExport(): Promise<StudentFinancial[]> {
  const { financials } = await getStudentFinancials();
  return financials;
}

export { todayISO };
