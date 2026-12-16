import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const title = String(body.title || "").trim();
    const message = String(body.message || "").trim();
    if (!title || !message) {
      return NextResponse.json({ status: "error", message: "Title and message are required." }, { status: 400 });
    }
    const id = crypto.randomUUID();
    await sql`INSERT INTO announcements (id, title, date, message, audience, important, posted_by, sent_to_parents)
      VALUES (${id}, ${title}, ${String(body.date || "")}, ${message}, ${String(body.audience || "All School")}, ${body.important === "Yes" ? "Yes" : "No"}, 'Md.Danish Ansari', 'No')`;
    return NextResponse.json({ status: "success", id });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Failed to create announcement." }, { status: 500 });
  }
}
