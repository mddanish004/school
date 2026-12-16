import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { uploads } from "@/lib/storage";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> }
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ status: "error", message: "Unauthorized." }, { status: 401 });
  }

  const { key } = await params;
  try {
    const url = await uploads.url(key.join("/"), { expiresIn: 3600 });
    return NextResponse.redirect(url);
  } catch {
    return NextResponse.json({ status: "error", message: "File not found." }, { status: 404 });
  }
}
