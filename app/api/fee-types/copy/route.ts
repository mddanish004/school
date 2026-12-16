import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { LEVELS } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = String(body.name || "");
    const amount = Number(body.amount) || 0;
    const frequency = String(body.frequency || "Monthly");
    const dueDay =
      body.due_day === null || body.due_day === undefined || String(body.due_day).trim() === ""
        ? null
        : Number(body.due_day);
    const lateFee = Number(body.late_fee_amount) || 0;
    const existingRows = await sql`SELECT name, class_name FROM fee_types`;
    const existingKeys = new Set(
      existingRows.map(
        (r) =>
          `${String((r as Record<string, unknown>).name)}|${String(
            (r as Record<string, unknown>).class_name
          )}`
      )
    );
    const missing = LEVELS.filter((c) => !existingKeys.has(`${name}|${c}`));
    for (const c of missing) {
      await sql`INSERT INTO fee_types (id, name, class_name, amount, frequency, due_day, late_fee_amount)
        VALUES (gen_random_uuid()::text, ${name}, ${c}, ${amount}, ${frequency}, ${dueDay}, ${lateFee})`;
    }
    return NextResponse.json({ status: "success", copied: missing.length });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Some copies failed." }, { status: 500 });
  }
}
