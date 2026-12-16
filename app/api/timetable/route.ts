import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const newSubject = String(body.new_subject || "").trim();
    if (newSubject) {
      await sql`INSERT INTO subjects (name) VALUES (${newSubject}) ON CONFLICT (name) DO NOTHING`;
    }
    const id = crypto.randomUUID();
    await sql`INSERT INTO timetable_slots (id, class_name, section, day, period_number, start_time, end_time, subject, teacher)
      VALUES (${id}, ${String(body.class_name || "")}, ${String(body.section || "")}, ${String(body.day || "")}, ${Number(body.period_number) || 1}, ${String(body.start_time || "")}, ${String(body.end_time || "")}, ${String(body.subject || "")}, ${String(body.teacher || "")})`;
    return NextResponse.json({ status: "success", id });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Failed to save slot." }, { status: 500 });
  }
}
