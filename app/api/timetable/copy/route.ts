import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const srcClass = String(body.source_class || "");
    const srcSection = String(body.source_section || "");
    const tgtClass = String(body.target_class || "");
    const tgtSection = String(body.target_section || "");
    if (!srcClass || !srcSection || !tgtClass || !tgtSection) {
      return NextResponse.json({ status: "error", message: "Select source and target." }, { status: 400 });
    }
    const source = await sql`
      SELECT * FROM timetable_slots WHERE class_name = ${srcClass} AND section = ${srcSection}
    `;
    for (const raw of source) {
      const s = raw as Record<string, unknown>;
      await sql`INSERT INTO timetable_slots (id, class_name, section, day, period_number, start_time, end_time, subject, teacher)
        VALUES (gen_random_uuid()::text, ${tgtClass}, ${tgtSection}, ${String(s.day)}, ${Number(s.period_number) || 1}, ${String(s.start_time)}, ${String(s.end_time)}, ${String(s.subject)}, ${String(s.teacher)})`;
    }
    return NextResponse.json({ status: "success", copied: source.length });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Some slots could not be copied." }, { status: 500 });
  }
}
