import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { LEVELS, SECTIONS } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const level = String(body.class_level || "").trim();
    const section = String(body.section || "").trim();
    if (!level) return NextResponse.json({ status: "error", message: "Pick a class level." }, { status: 400 });
    if (!section) return NextResponse.json({ status: "error", message: "Pick a section." }, { status: 400 });
    const dup = await sql`SELECT id FROM classes WHERE class_level = ${level} AND section = ${section} LIMIT 1`;
    if (dup.length) {
      return NextResponse.json(
        { status: "error", message: `Class ${level}-${section} already exists.` },
        { status: 400 }
      );
    }
    let order = Number(body.display_order);
    if (!body.display_order || !Number.isFinite(order) || order === 0) {
      order = (LEVELS.indexOf(level) + 1) * 10 + SECTIONS.indexOf(section);
    }
    const id = crypto.randomUUID();
    await sql`INSERT INTO classes (id, class_level, section, class_teacher, display_order)
      VALUES (${id}, ${level}, ${section}, ${String(body.class_teacher || "")}, ${order})`;
    return NextResponse.json({ status: "success", id });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Error creating class." }, { status: 500 });
  }
}
