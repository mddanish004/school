import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { computeStaffDues } from "@/lib/finance";
import { todayISO } from "@/lib/format";
import type { Staff, StaffPayment } from "@/lib/types";

function mapStaffPayment(r: Record<string, unknown>): StaffPayment {
  return {
    id: String(r.id),
    staff_id: String(r.staff_id),
    staff_name: String(r.staff_name || ""),
    role: String(r.role || ""),
    month_year: String(r.month_year || ""),
    monthly_salary: Number(r.monthly_salary) || 0,
    amount_paid: Number(r.amount_paid) || 0,
    previous_due: Number(r.previous_due) || 0,
    total_due: Number(r.total_due) || 0,
    remaining_due: Number(r.remaining_due) || 0,
    payment_date: String(r.payment_date || ""),
    payment_mode: String(r.payment_mode || "Cash"),
    receipt_no: String(r.receipt_no || ""),
    status: String(r.status || "Paid"),
    remarks: String(r.remarks || ""),
    created_at: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at || ""),
  };
}

async function generateReceiptNo(date: string): Promise<string> {
  const ym = date.replace(/-/g, "").slice(0, 6) || todayISO().replace(/-/g, "").slice(0, 6);
  for (let i = 0; i < 20; i++) {
    const no = `SAL-${ym}-${Math.floor(1000 + Math.random() * 9000)}`;
    const exists = await sql`SELECT id FROM salary_payments WHERE receipt_no = ${no} LIMIT 1`;
    if (!exists.length) return no;
  }
  return `SAL-${ym}-${Date.now().toString().slice(-4)}`;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const staffId = String(body.staff_id || "");
    const month = String(body.month_year || "");
    const amount = Number(body.amount_paid) || 0;
    if (!staffId) {
      return NextResponse.json({ status: "error", message: "Select a staff member." }, { status: 400 });
    }
    if (!month) {
      return NextResponse.json({ status: "error", message: "Select a salary month." }, { status: 400 });
    }
    if (!(amount > 0)) {
      return NextResponse.json({ status: "error", message: "Please enter a valid payment amount." }, { status: 400 });
    }
    const staffRows = await sql`SELECT * FROM staff WHERE id = ${staffId}`;
    if (!staffRows.length) {
      return NextResponse.json({ status: "error", message: "Staff member not found." }, { status: 404 });
    }
    const sr = staffRows[0] as Record<string, unknown>;
    const staff: Staff = {
      id: String(sr.id),
      name: String(sr.name || ""),
      employee_id: String(sr.employee_id || ""),
      email: String(sr.email || ""),
      phone: String(sr.phone || ""),
      department: String(sr.department || ""),
      subjects: String(sr.subjects || ""),
      designation: String(sr.designation || ""),
      qualification: String(sr.qualification || ""),
      joining_date: String(sr.joining_date || ""),
      role: String(sr.role || "Teacher"),
      monthly_salary: Number(sr.monthly_salary) || 0,
      opening_balance: Number(sr.opening_balance) || 0,
      status: String(sr.status || "Active"),
      login_invited: String(sr.login_invited || ""),
    };
    const payRows = await sql`SELECT * FROM salary_payments WHERE staff_id = ${staffId}`;
    const payments = payRows.map((r) => mapStaffPayment(r as Record<string, unknown>));
    const breakdown = computeStaffDues(staff, payments, month);
    const totalDue = breakdown.fixedSalary + breakdown.previousDue;
    const remainingDue = Math.round((totalDue - breakdown.paidThisMonth - amount) * 100) / 100;
    const date = String(body.payment_date || todayISO());
    const receiptNo = await generateReceiptNo(date);
    const id = crypto.randomUUID();
    const mode = String(body.payment_mode || "Cash");
    const remarks = String(body.remarks || "");
    await sql`INSERT INTO salary_payments (
      id, staff_id, staff_name, role, month_year, monthly_salary, amount_paid,
      previous_due, total_due, remaining_due, payment_date, payment_mode,
      receipt_no, status, remarks
    ) VALUES (
      ${id}, ${staff.id}, ${staff.name}, ${staff.role}, ${month}, ${staff.monthly_salary},
      ${amount}, ${breakdown.previousDue}, ${totalDue}, ${remainingDue}, ${date}, ${mode},
      ${receiptNo}, 'Paid', ${remarks}
    )`;
    const payment: StaffPayment = {
      id,
      staff_id: staff.id,
      staff_name: staff.name,
      role: staff.role,
      month_year: month,
      monthly_salary: staff.monthly_salary,
      amount_paid: amount,
      previous_due: breakdown.previousDue,
      total_due: totalDue,
      remaining_due: remainingDue,
      payment_date: date,
      payment_mode: mode,
      receipt_no: receiptNo,
      status: "Paid",
      remarks,
    };
    return NextResponse.json({ status: "success", payment });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Payment failed." }, { status: 500 });
  }
}
