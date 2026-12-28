import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/users/sign_in",
  publicRoutes: ["/users/sign_in"],
});

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
