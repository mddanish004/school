import { NextResponse } from "next/server";
import { functionBaseUrl } from "@neon/env";
import { auth } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import { uploads } from "@/lib/storage";

export async function GET() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result: Record<string, unknown> = { user: session.user.email };

  try {
    const [row] = await sql`SELECT count(*)::int AS count FROM students`;
    result.postgres = { ok: true, students: (row as { count: number }).count };
  } catch (err) {
    result.postgres = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  try {
    const url = functionBaseUrl("hello");
    const res = await fetch(url);
    result.functions = { ok: res.ok, url, response: await res.text() };
  } catch (err) {
    result.functions = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  try {
    const listed = await uploads.list({ prefix: "school-logos/" });
    result.storage = { ok: true, objects: listed.items.length };
  } catch (err) {
    result.storage = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  result.realtime = {
    ok: Boolean(process.env.NEON_REALTIME_URL && process.env.NEON_REALTIME_SECRET),
  };

  return NextResponse.json(result);
}
