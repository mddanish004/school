import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ status: "error", message: "Staff name is required." }, { status: 400 });
    }
    await sql`UPDATE staff SET
      name = ${name},
      employee_id = ${String(body.employee_id || "")},
      role = ${String(body.role || "Teacher")},
      monthly_salary = ${Number(body.monthly_salary) || 0},
      opening_balance = ${Number(body.opening_balance) || 0},
      phone = ${String(body.phone || "")},
      email = ${String(body.email || "")},
      department = ${String(body.department || "")},
      designation = ${String(body.designation || "")},
      subjects = ${String(body.subjects || "")},
      qualification = ${String(body.qualification || "")},
      joining_date = ${String(body.joining_date || "")},
      status = ${String(body.status || "Active")}
      WHERE id = ${id}`;
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Failed to save staff record." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await sql`DELETE FROM staff WHERE id = ${id}`;
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Failed to delete staff." }, { status: 500 });
  }
}
