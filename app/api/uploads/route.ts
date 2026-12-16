import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { uploads } from "@/lib/storage";

// Vercel rejects request bodies over 4.5 MB before the route runs.
const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(request: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ status: "error", message: "Unauthorized." }, { status: 401 });
  }

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ status: "error", message: "A file is required." }, { status: 400 });
    }
    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ status: "error", message: "Only image uploads are allowed." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ status: "error", message: "Image must be 4 MB or smaller." }, { status: 400 });
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "upload";
    const key = `school-logos/${crypto.randomUUID()}-${safeName}`;
    await uploads.upload(key, file, {
      contentType: file.type || "application/octet-stream",
      cacheControl: "private, max-age=300",
    });
    return NextResponse.json({ status: "success", key, url: `/api/uploads/${key}` });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ status: "error", message: "Upload failed." }, { status: 500 });
  }
}
