import { NextResponse } from "next/server";

export async function middleware(request) {
  const accessToken = request.cookies.get("access_token")?.value;
  const refreshToken = request.cookies.get("refresh_token")?.value;

  if (accessToken || refreshToken) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = "/auth/login";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/chat/:path*",
    "/profile/:path*",
    "/api/messages/:path*",
    "/api/contacts/:path*"
  ],
};