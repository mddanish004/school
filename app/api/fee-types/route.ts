import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = String(body.name || "").trim();
    const className = String(body.class_name || "All").trim();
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
    const id = crypto.randomUUID();
    await sql`INSERT INTO fee_types (id, name, class_name, amount, frequency, due_day, late_fee_amount)
      VALUES (${id}, ${name}, ${className}, ${amount}, ${String(body.frequency || "Monthly")}, ${dueDay}, ${Number(body.late_fee_amount) || 0})`;
    return NextResponse.json({ status: "success", id });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Could not save the fee type." }, { status: 500 });
  }
}
