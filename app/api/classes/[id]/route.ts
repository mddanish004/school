import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    const level = String(body.class_level || "");
    const section = String(body.section || "");
    const dup = await sql`
      SELECT id FROM classes WHERE class_level = ${level} AND section = ${section} AND id <> ${id} LIMIT 1
    `;
    if (dup.length) {
      return NextResponse.json({ status: "error", message: "That class and section already exists." }, { status: 400 });
    }
    await sql`UPDATE classes SET
      class_level = ${level},
      section = ${section},
      class_teacher = ${String(body.class_teacher || "")},
      display_order = ${Number(body.display_order) || 0}
      WHERE id = ${id}`;
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Update error" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await sql`DELETE FROM classes WHERE id = ${id}`;
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Delete error" }, { status: 500 });
  }
}
