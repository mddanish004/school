import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ status: "error", message: "Name is required." }, { status: 400 });
    }
    const rows = await sql`SELECT id FROM users ORDER BY created_at LIMIT 1`;
    if (rows.length) {
      const id = String((rows[0] as Record<string, unknown>).id);
      await sql`UPDATE users SET name = ${name} WHERE id = ${id}`;
    } else {
      await sql`INSERT INTO users (id, name, email) VALUES ('234615', ${name}, 'mddanishansaridmhss@gmail.com')`;
    }
    return NextResponse.json({ status: "success" });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Could not update profile." }, { status: 500 });
  }
}
