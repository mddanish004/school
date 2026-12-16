import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { announcementsQuery, realtime } from "@/lib/realtime/server";

export async function GET() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sealed = await realtime.seal({ query: announcementsQuery() });
  return NextResponse.json(sealed);
}
