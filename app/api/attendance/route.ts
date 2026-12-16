import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      date?: string;
      class_name?: string;
      section?: string;
      records?: { id: string; status: string }[];
    };
    const date = String(body.date || "");
    const className = String(body.class_name || "");
    const section = String(body.section || "");
    const records = Array.isArray(body.records) ? body.records : [];
    if (!date || !className || !section) {
      return NextResponse.json({ status: "error", message: "Missing class or date." }, { status: 400 });
    }
    const ids: Record<string, string> = {};
    for (const rec of records) {
      const status = ["Present", "Absent", "Late"].includes(rec.status)
        ? rec.status
        : "Present";
      const rows = await sql`
        INSERT INTO attendance (id, student_id, attendance_date, status, marked_by_id, class, section, parent_notified)
        VALUES (gen_random_uuid()::text, ${rec.id}, ${date}, ${status}, '6b200bbecce07d3014b66c8d', ${className}, ${section}, 'No')
        ON CONFLICT (student_id, attendance_date) DO UPDATE SET
          status = EXCLUDED.status,
          marked_by_id = EXCLUDED.marked_by_id,
          class = EXCLUDED.class,
          section = EXCLUDED.section,
          updated_at = now()
        RETURNING id
      `;
      if (rows.length) ids[rec.id] = String((rows[0] as Record<string, unknown>).id);
    }
    return NextResponse.json({ status: "success", ids });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Could not save attendance." }, { status: 500 });
  }
}
