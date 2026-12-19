import { NextResponse, type NextRequest } from "next/server";
import { GUEST_COOKIE, guestCookieOptions, requestProtocol } from "./lib/cookies";

export function middleware(request: NextRequest) {
  if (request.cookies.get(GUEST_COOKIE)?.value) return NextResponse.next();
  const token = crypto.randomUUID();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-oti-guest", token);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.cookies.set(GUEST_COOKIE, token, guestCookieOptions(requestProtocol(request)));
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|map|txt)$).*)"],
};
