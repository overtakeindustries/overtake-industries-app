export const SESSION_COOKIE = "oti_session";
export const GUEST_COOKIE = "oti_guest";
export const SHOPIFY_CART_COOKIE = "oti_shopify_cart";

export function requestProtocol(request: { headers: Headers; url?: string; nextUrl?: { protocol: string } }) {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (forwarded === "https" || forwarded === "http") return `${forwarded}:`;
  if (request.nextUrl?.protocol) return request.nextUrl.protocol;
  if (request.url) return new URL(request.url).protocol;
  return "http:";
}

function secureCookie(protocol: string) {
  if (process.env.COOKIE_SECURE === "1") return true;
  if (process.env.COOKIE_SECURE === "0") return false;
  return protocol === "https:" || protocol === "https";
}

export function sessionCookieOptions(protocol: string) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: secureCookie(protocol),
    maxAge: 60 * 60 * 24 * 30,
  };
}

export function guestCookieOptions(protocol: string) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: secureCookie(protocol),
    maxAge: 60 * 60 * 24 * 400,
  };
}

export function shopifyCartCookieOptions(protocol: string) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: secureCookie(protocol),
    maxAge: 60 * 60 * 24 * 14,
  };
}
