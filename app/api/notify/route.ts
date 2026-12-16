import { NextResponse } from "next/server";
import { sql, str } from "@/lib/db";
import { todayISO } from "@/lib/format";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = str(body.id);
    const docname = str(body.docname);
    if (!id || !docname) return NextResponse.json({ status: "success" });
    const today = todayISO();
    if (docname === "Students") {
      await sql`UPDATE students SET parent_notified = 'Yes', notified_channel = 'WhatsApp', notified_date = ${today}, updated_at = now() WHERE id = ${id}`;
    } else if (docname === "Attendance") {
      await sql`UPDATE attendance SET parent_notified = 'Yes', notified_channel = 'WhatsApp', notified_date = ${today}, updated_at = now() WHERE id = ${id}`;
    } else if (docname === "Announcements") {
      await sql`UPDATE announcements SET sent_to_parents = 'Yes', notified_date = ${today} WHERE id = ${id}`;
    }
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
}
