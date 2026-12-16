export const SESSION_COOKIE = "oti_session";
export const GUEST_COOKIE = "oti_guest";

function secureCookie(protocol: string) {
  if (process.env.COOKIE_SECURE === "1") return true;
  if (process.env.COOKIE_SECURE === "0") return false;
  return protocol === "https:";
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
