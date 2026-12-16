import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";

const { POST: authPost } = auth.handler();

async function signOutAndRedirect(request: Request) {
  const headers = new Headers(request.headers);
  headers.set("origin", request.headers.get("origin") || new URL(request.url).origin);
  if (!headers.has("content-type")) headers.set("content-type", "application/json");
  const signOutRequest = new Request(new URL("/api/auth/sign-out", request.url), {
    method: "POST",
    headers,
    body: "{}",
  });
  const res = await authPost(signOutRequest, {
    params: Promise.resolve({ path: ["sign-out"] }),
  });
  const redirect = NextResponse.redirect(new URL("/users/sign_in", request.url));
  for (const cookie of res.headers.getSetCookie()) {
    redirect.headers.append("set-cookie", cookie);
  }
  return redirect;
}

export async function GET(request: Request) {
  return signOutAndRedirect(request);
}

export async function DELETE(request: Request) {
  return signOutAndRedirect(request);
}

export async function POST(request: Request) {
  return signOutAndRedirect(request);
}
