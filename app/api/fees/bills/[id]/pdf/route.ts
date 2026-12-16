import { connection } from "next/server";
import { sql } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { buildBillPdf, type BillPdfData } from "@/lib/pdf";
import { relationLabel, todayISO } from "@/lib/format";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  await connection();
  try {
    const { id } = await params;
    const [settings, studentRows, ledgerRows, paymentRows] = await Promise.all([
      getSettings(),
      sql`SELECT * FROM students WHERE id = ${id}`,
      sql`SELECT * FROM fee_ledger WHERE student_id = ${id}`,
      sql`SELECT * FROM payments WHERE student_id = ${id}`,
    ]);
    if (!studentRows.length) return new Response("Student not found", { status: 404 });
    const student = studentRows[0] as Record<string, unknown>;
    const opening = Number(student.opening_dues) || 0;
    const ledgerDue = ledgerRows.reduce((sum, r) => {
      const row = r as Record<string, unknown>;
      return sum + (Number(row.amount_due) || 0) + (Number(row.late_fee) || 0);
    }, 0);
    const concession = paymentRows.reduce(
      (sum, r) => sum + (Number((r as Record<string, unknown>).concession) || 0),
      0
    );
    const paid = paymentRows.reduce(
      (sum, r) => sum + (Number((r as Record<string, unknown>).amount) || 0),
      0
    );
    const totalOutstanding = Math.max(0, opening + ledgerDue - concession - paid);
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
      if (outstanding && String(row.due_date || "").startsWith(currentMonth)) {
        currentMonthFee += outstanding;
      }
    }
    currentMonthFee = Math.min(currentMonthFee, totalOutstanding);
    const today = todayISO();
    const data: BillPdfData = {
      student_name: String(student.name || ""),
      admission_number: String(student.admission_number || ""),
      class_name: String(student.class_name || ""),
      section: String(student.section || ""),
      father_name: String(student.father_name || student.parent_name || ""),
      relation_label: relationLabel(String(student.gender || ""), "S/O or D/O"),
      address: String(student.address || ""),
      previous_dues: Math.max(0, totalOutstanding - currentMonthFee),
      current_month_fee: currentMonthFee,
      total_outstanding: totalOutstanding,
      bill_no: `BILL-${today.replace(/-/g, "")}-${String(id).slice(-4).toUpperCase()}`,
      date: today,
    };
    const bytes = await buildBillPdf(data, settings);
    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${data.bill_no}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error(err);
    return new Response("Could not generate bill PDF", { status: 500 });
  }
}
