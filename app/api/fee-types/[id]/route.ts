import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    const amount = Number(body.amount);
    if (!(amount > 0)) {
      return NextResponse.json({ status: "error", message: "Enter an amount." }, { status: 400 });
    }
    let dueDay: number | null = null;
    if (body.due_day !== undefined && body.due_day !== null && String(body.due_day).trim() !== "") {
      dueDay = parseInt(String(body.due_day), 10);
      if (!Number.isFinite(dueDay) || dueDay < 1 || dueDay > 31) {
        return NextResponse.json({ status: "error", message: "Due day must be 1 to 31." }, { status: 400 });
      }
    }
    await sql`UPDATE fee_types SET
      name = ${String(body.name || "")},
      class_name = ${String(body.class_name || "All")},
      amount = ${amount},
      frequency = ${String(body.frequency || "Monthly")},
      due_day = ${dueDay},
      late_fee_amount = ${Number(body.late_fee_amount) || 0}
      WHERE id = ${id}`;
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Could not save the fee type." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await sql`DELETE FROM fee_types WHERE id = ${id}`;
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Error deleting record." }, { status: 500 });
  }
}
