import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ status: "error", message: "Staff name is required." }, { status: 400 });
    }
    const id = crypto.randomUUID();
    await sql`INSERT INTO staff (
      id, name, employee_id, role, monthly_salary, opening_balance, phone, email,
      department, designation, subjects, qualification, joining_date, status
    ) VALUES (
      ${id}, ${name}, ${String(body.employee_id || "")}, ${String(body.role || "Teacher")},
      ${Number(body.monthly_salary) || 0}, ${Number(body.opening_balance) || 0},
      ${String(body.phone || "")}, ${String(body.email || "")}, ${String(body.department || "")},
      ${String(body.designation || "")}, ${String(body.subjects || "")},
      ${String(body.qualification || "")}, ${String(body.joining_date || "")},
      ${String(body.status || "Active")}
    )`;
    return NextResponse.json({ status: "success", id });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Failed to save staff record." }, { status: 500 });
  }
}
