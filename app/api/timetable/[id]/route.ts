import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await request.json()) as Record<string, unknown>;
    const newSubject = String(body.new_subject || "").trim();
    if (newSubject) {
      await sql`INSERT INTO subjects (name) VALUES (${newSubject}) ON CONFLICT (name) DO NOTHING`;
    }
    await sql`UPDATE timetable_slots SET
      class_name = ${String(body.class_name || "")},
      section = ${String(body.section || "")},
      day = ${String(body.day || "")},
      period_number = ${Number(body.period_number) || 1},
      start_time = ${String(body.start_time || "")},
      end_time = ${String(body.end_time || "")},
      subject = ${String(body.subject || "")},
      teacher = ${String(body.teacher || "")}
      WHERE id = ${id}`;
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Failed to save slot." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await sql`DELETE FROM timetable_slots WHERE id = ${id}`;
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Failed to delete slot." }, { status: 500 });
  }
}
