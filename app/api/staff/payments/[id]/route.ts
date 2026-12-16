import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    const existingRows = await sql`SELECT * FROM salary_payments WHERE id = ${id}`;
    if (!existingRows.length) {
      return NextResponse.json({ status: "error", message: "Payment not found." }, { status: 404 });
    }
    const p = existingRows[0] as Record<string, unknown>;
    // Status-only update (cancel / restore)
    if (
      body.status !== undefined &&
      body.amount_paid === undefined &&
      body.payment_date === undefined
    ) {
      await sql`UPDATE salary_payments SET status = ${String(body.status)} WHERE id = ${id}`;
      return NextResponse.json({ status: "success" });
    }
    const amount = Number(body.amount_paid) || 0;
    if (!(amount > 0)) {
      return NextResponse.json({ status: "error", message: "Amount must be greater than zero." }, { status: 400 });
    }
    const totalDue = Number(p.total_due) || 0;
    const remainingDue = Math.round((totalDue - amount) * 100) / 100;
    const monthYear = String(body.month_year || p.month_year || "");
    await sql`UPDATE salary_payments SET
      month_year = ${monthYear},
      amount_paid = ${amount},
      payment_date = ${String(body.payment_date || p.payment_date || "")},
      payment_mode = ${String(body.payment_mode || p.payment_mode || "Cash")},
      status = ${String(body.status || "Paid")},
      remarks = ${String(body.remarks || "")},
      remaining_due = ${remainingDue}
      WHERE id = ${id}`;
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Update failed." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await sql`DELETE FROM salary_payments WHERE id = ${id}`;
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Delete failed." }, { status: 500 });
  }
}
