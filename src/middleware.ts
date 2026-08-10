import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export default auth((req) => {
  if (!req.auth) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", req.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
});

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/projects/:path*",
    "/tasks/:path*",
    "/boq/:path*",
    "/procurement/:path*",
    "/reports/:path*",
    "/photos/:path*",
    "/issues/:path*",
    "/approvals/:path*",
    "/expenses/:path*",
    "/documents/:path*",
    "/settings/:path*",
  ],
};
