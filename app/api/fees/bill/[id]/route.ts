import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { relationLabel, todayISO } from "@/lib/format";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const [settings, studentRows, ledgerRows, paymentRows] = await Promise.all([
      getSettings(),
      sql`SELECT * FROM students WHERE id = ${id}`,
      sql`SELECT * FROM fee_ledger WHERE student_id = ${id} ORDER BY due_date, created_at`,
      sql`SELECT * FROM payments WHERE student_id = ${id}`,
    ]);
    if (!studentRows.length) {
      return NextResponse.json({ status: "error", message: "Student not found." }, { status: 404 });
    }
    const student = studentRows[0] as Record<string, unknown>;
    const opening = Number(student.opening_dues) || 0;
    const ledgerDue = ledgerRows.reduce(
      (sum, r) => {
        const row = r as Record<string, unknown>;
        return sum + (Number(row.amount_due) || 0) + (Number(row.late_fee) || 0);
      },
      0
    );
    const totalDue = opening + ledgerDue;
    const concession = paymentRows.reduce(
      (sum, r) => sum + (Number((r as Record<string, unknown>).concession) || 0),
      0
    );
    const paid = paymentRows.reduce(
      (sum, r) => sum + (Number((r as Record<string, unknown>).amount) || 0),
      0
    );
    const balance = Math.round((totalDue - concession - paid) * 100) / 100;
    const totalOutstanding = Math.max(0, balance);
    const currentMonth = todayISO().slice(0, 7);
    let currentMonthFee = 0;
    for (const raw of ledgerRows) {
      const row = raw as Record<string, unknown>;
      const outstanding = Math.max(
        0,
        (Number(row.amount_due) || 0) +
          (Number(row.late_fee) || 0) -
          (Number(row.amount_paid) || 0) -
          (Number(row.concession_amount) || 0)
      );
      if (!outstanding) continue;
      if (String(row.due_date || "").startsWith(currentMonth)) {
        currentMonthFee += outstanding;
      }
    }
    currentMonthFee = Math.min(currentMonthFee, totalOutstanding);
    const previousDues = Math.max(0, totalOutstanding - currentMonthFee);
    const today = todayISO();
    const billNo = `BILL-${today.replace(/-/g, "")}-${String(id).slice(-4).toUpperCase()}`;
    const gender = String(student.gender || "");
    const data = {
      status: "success",
      student_name: String(student.name || ""),
      admission_number: String(student.admission_number || ""),
      class_name: String(student.class_name || ""),
      section: String(student.section || ""),
      father_name: String(student.father_name || student.parent_name || ""),
      relation_label: relationLabel(gender, "S/O or D/O"),
      address: String(student.address || ""),
      previous_dues: previousDues,
      current_month_fee: currentMonthFee,
      total_outstanding: totalOutstanding,
      bill_no: billNo,
      date: today,
      pdf_url: `/api/fees/bills/${id}/pdf`,
      parent_phone: String(student.parent_phone || ""),
      school_name: settings.school_name,
      school_address: settings.address,
      school_phone: settings.phone,
    };
    return NextResponse.json(data);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Could not generate fee bill." }, { status: 500 });
  }
}
