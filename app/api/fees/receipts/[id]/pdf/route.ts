import { connection } from "next/server";
import { sql } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { buildReceiptPdf } from "@/lib/pdf";
import type { Payment } from "@/lib/types";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  await connection();
  try {
    const { id } = await params;
    const [rows, settings] = await Promise.all([
      sql`SELECT * FROM payments WHERE id = ${id} OR receipt_no = ${id} LIMIT 1`,
      getSettings(),
    ]);
    if (!rows.length) {
      return new Response("Receipt not found", { status: 404 });
    }
    const r = rows[0] as Record<string, unknown>;
    let allocations: Payment["allocations"] = [];
    if (Array.isArray(r.allocations)) allocations = r.allocations as Payment["allocations"];
    else if (typeof r.allocations === "string") {
      try {
        allocations = JSON.parse(r.allocations);
      } catch {
        allocations = [];
      }
    }
    const payment: Payment = {
      id: String(r.id),
      receipt_no: String(r.receipt_no || ""),
      student_id: String(r.student_id || ""),
      student_name: String(r.student_name || ""),
      father_name: String(r.father_name || ""),
      gender: String(r.gender || ""),
      relation_label: String(r.relation_label || "S/O or D/O"),
      class_name: String(r.class_name || ""),
      section: String(r.section || ""),
      address: String(r.address || ""),
      admission_number: String(r.admission_number || ""),
      roll_no: String(r.roll_no || ""),
      parent_phone: String(r.parent_phone || ""),
      fee_month: String(r.fee_month || ""),
      fee_types: String(r.fee_types || "Fee payment"),
      payment_date: String(r.payment_date || ""),
      payment_method: String(r.payment_method || "Cash"),
      reference_no: String(r.reference_no || ""),
      amount: Number(r.amount) || 0,
      concession: Number(r.concession) || 0,
      concession_reason: String(r.concession_reason || ""),
      note: String(r.note || ""),
      collected_by: String(r.collected_by || ""),
      balance_after: Number(r.balance_after) || 0,
      allocations,
    };
    const bytes = await buildReceiptPdf(payment, settings);
    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Receipt_${payment.receipt_no}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error(err);
    return new Response("Could not generate receipt PDF", { status: 500 });
  }
}
