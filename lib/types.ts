export const LEVELS = [
  "Play Group",
  "Nursery",
  "LKG",
  "UKG",
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "11",
  "12",
];

export const SECTIONS = ["A", "B", "C", "D", "E", "F"];
export const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export const STAFF_ROLES = [
  "Admin",
  "Accountant",
  "Teacher",
  "Sweeper",
  "Driver",
  "Watchman",
  "Shopkeeper/Seller",
  "Other",
];

export const AUDIENCE_OPTIONS = [
  "All School",
  "Staff only",
  "Class Nursery",
  "Class LKG",
  "Class UKG",
  "Class 1",
  "Class 2",
  "Class Play Group",
  "Nursery A",
  "Nursery B",
  "LKG A",
  "UKG A",
  "1 A",
  "2 A",
  "Play Group A",
];

export type Settings = {
  id: number;
  school_name: string;
  logo: string;
  address: string;
  phone: string;
  email: string;
  affiliation_board: string;
  udise_code: string;
  current_academic_year: string;
  academic_year_start_month: number;
  whatsapp_country_code: string;
  language: string;
  receipt_prefix: string;
  receipt_next_number: number;
  grade_scale: { label: string; min: string | number }[];
  whatsapp_template_absence: string;
  whatsapp_template_receipt: string;
  whatsapp_template_reminder: string;
  whatsapp_template_announcement: string;
};

export type Student = {
  id: string;
  admission_number: string;
  name: string;
  class_name: string;
  section: string;
  roll_no: string;
  status: string;
  father_name: string;
  mother_name: string;
  parent_name: string;
  parent_id: string;
  parent_phone: string;
  secondary_phone: string;
  parent_email: string;
  date_of_birth: string;
  gender: string;
  blood_group: string;
  admission_date: string;
  previous_school: string;
  address: string;
  opening_dues: number;
  monthly_tuition_fee: number | null;
  transportation_opt_in: string;
  transportation_fee: number;
  academic_year: string;
  parent_notified: string;
  notified_channel: string;
  notified_date: string;
  created_at?: string;
  updated_at?: string;
};

export type Allocation = {
  fee_type: string;
  period: string;
  amount: number;
  concession: number;
  ledger_id?: string;
};

export type Payment = {
  id: string;
  receipt_no: string;
  student_id: string;
  student_name: string;
  father_name: string;
  gender: string;
  relation_label: string;
  class_name: string;
  section: string;
  address: string;
  admission_number: string;
  roll_no: string;
  parent_phone: string;
  fee_month: string;
  fee_types: string;
  payment_date: string;
  payment_method: string;
  reference_no: string;
  amount: number;
  concession: number;
  concession_reason: string;
  note: string;
  collected_by: string;
  balance_after: number;
  allocations: Allocation[];
  created_at?: string;
};

export type FeeType = {
  id: string;
  name: string;
  class_name: string;
  amount: number;
  frequency: string;
  due_day: number | null;
  late_fee_amount: number;
};

export type FeeLedgerRow = {
  id: string;
  student_id: string;
  student_name: string;
  fee_type_name: string;
  period_label: string;
  amount_due: number;
  amount_paid: number;
  concession_amount: number;
  late_fee: number;
  balance: number;
  status: string;
  due_date: string;
  fee_month: string;
  payment_date: string;
  payment_method: string;
  reference_no: string;
  receipt_no: string;
  collected_by: string;
  concession_reason: string;
  note: string;
  created_at?: string;
};

export type StudentFinancial = Student & {
  total_due: number;
  opening_due: number;
  ledger_due: number;
  concession: number;
  paid: number;
  balance: number;
  fee_status: string;
  collect_status: string;
  receipt_count: number;
  earliest_due: string;
};

export type ClassRow = {
  id: string;
  class_level: string;
  section: string;
  class_teacher: string;
  display_order: number;
  student_count?: number;
};

export type Staff = {
  id: string;
  name: string;
  employee_id: string;
  email: string;
  phone: string;
  department: string;
  subjects: string;
  designation: string;
  qualification: string;
  joining_date: string;
  role: string;
  monthly_salary: number;
  opening_balance: number;
  status: string;
  login_invited: string;
  created_at?: string;
};

export type StaffPayment = {
  id: string;
  staff_id: string;
  staff_name: string;
  role: string;
  month_year: string;
  monthly_salary: number;
  amount_paid: number;
  previous_due: number;
  total_due: number;
  remaining_due: number;
  payment_date: string;
  payment_mode: string;
  receipt_no: string;
  status: string;
  remarks: string;
  created_at?: string;
};

export type AttendanceRecord = {
  id: string;
  student_id: string;
  attendance_date: string;
  status: string;
  class: string;
  section: string;
  parent_notified: string;
  notified_channel: string;
  notified_date: string;
};

export type StaffAttendanceRecord = {
  id: string;
  staff_id: string;
  staff_name: string;
  date: string;
  status: string;
  remarks: string;
  marked_by: string;
  created_at?: string;
};

export type TimetableSlot = {
  id: string;
  class_name: string;
  section: string;
  day: string;
  period_number: number;
  start_time: string;
  end_time: string;
  subject: string;
  teacher: string;
};

export type Announcement = {
  id: string;
  title: string;
  date: string;
  message: string;
  audience: string;
  important: string;
  posted_by: string;
  sent_to_parents: string;
  notified_date: string;
  created_at?: string;
};

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  interested_in: string;
  role: string;
};
