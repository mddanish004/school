import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { todayISO } from "@/lib/format";
import type { StaffPayment } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const staffId = String(body.staff_id || "");
    const amount = Number(body.amount_paid) || 0;
    if (!staffId) {
      return NextResponse.json({ status: "error", message: "Staff member not found." }, { status: 400 });
    }
    if (!(amount > 0)) {
      return NextResponse.json({ status: "error", message: "Please enter a valid amount." }, { status: 400 });
    }
    const rows = await sql`SELECT * FROM staff WHERE id = ${staffId}`;
    if (!rows.length) {
      return NextResponse.json({ status: "error", message: "Staff member not found." }, { status: 404 });
    }
    const s = rows[0] as Record<string, unknown>;
    const balance = Number(s.opening_balance) || 0;
    if (amount > balance) {
      return NextResponse.json({ status: "error", message: "Amount cannot exceed opening balance." }, { status: 400 });
    }
    const date = String(body.payment_date || todayISO());
    const ym = date.replace(/-/g, "").slice(0, 6);
    let receiptNo = `SAL-${ym}-${Math.floor(1000 + Math.random() * 9000)}`;
    for (let i = 0; i < 10; i++) {
      const exists = await sql`SELECT id FROM salary_payments WHERE receipt_no = ${receiptNo} LIMIT 1`;
      if (!exists.length) break;
      receiptNo = `SAL-${ym}-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    const id = crypto.randomUUID();
    const mode = String(body.payment_mode || "Cash");
    const remarks = String(body.remarks || "");
    const remaining = Math.round((balance - amount) * 100) / 100;
    await sql`INSERT INTO salary_payments (
      id, staff_id, staff_name, role, month_year, monthly_salary, amount_paid,
      previous_due, total_due, remaining_due, payment_date, payment_mode,
      receipt_no, status, remarks
    ) VALUES (
      ${id}, ${staffId}, ${String(s.name || "")}, ${String(s.role || "")}, 'Opening Dues', 0,
      ${amount}, 0, ${balance}, ${remaining}, ${date}, ${mode}, ${receiptNo}, 'Paid', ${remarks}
    )`;
    await sql`UPDATE staff SET opening_balance = ${remaining} WHERE id = ${staffId}`;
    const payment: StaffPayment = {
      id,
      staff_id: staffId,
      staff_name: String(s.name || ""),
      role: String(s.role || ""),
      month_year: "Opening Dues",
      monthly_salary: 0,
      amount_paid: amount,
      previous_due: 0,
      total_due: balance,
      remaining_due: remaining,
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
