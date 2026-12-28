import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { dmy, todayISO } from "@/lib/format";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const studentId = String(body.student_id || "");
    const category = String(body.item_category || "Uniform");
    const itemName = String(body.item_name || "").trim();
    const unitPrice = Number(body.unit_price) || 0;
    const qty = Math.max(1, parseInt(String(body.quantity || "1"), 10) || 1);
    const total = unitPrice * qty;
    const period = String(body.period_label || "").trim() || dmy(todayISO());
    if (!studentId) {
      return NextResponse.json({ status: "error", message: "Please select a student." }, { status: 400 });
    }
    if (!itemName) {
      return NextResponse.json({ status: "error", message: "Enter the item name." }, { status: 400 });
    }
    if (!(total > 0)) {
      return NextResponse.json({ status: "error", message: "Enter a valid price greater than zero." }, { status: 400 });
    }
    const rows = await sql`SELECT id, name FROM students WHERE id = ${studentId}`;
    if (!rows.length) {
      return NextResponse.json({ status: "error", message: "Student not found." }, { status: 404 });
    }
    const studentName = String((rows[0] as Record<string, unknown>).name);
    await sql`INSERT INTO fee_ledger (
      id, student_id, student_name, fee_type_name, period_label, amount_due, amount_paid,
      concession_amount, late_fee, balance, status, due_date, fee_month
    ) VALUES (
      gen_random_uuid()::text, ${studentId}, ${studentName}, ${`${category}: ${itemName} (x${qty})`},
      ${period}, ${total}, 0, 0, 0, ${total}, 'Unpaid', ${todayISO()}, ${period}
    )`;
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Failed to save purchase item." }, { status: 500 });
  }
}
