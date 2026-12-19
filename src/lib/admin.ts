import "server-only";

import { getViewer } from "./identity";

const DEFAULT_ADMIN_EMAIL = "overtakeindustry@gmail.com";

export function adminEmails() {
  const raw = process.env.ADMIN_EMAILS?.trim() || DEFAULT_ADMIN_EMAIL;
  return raw
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined) {
  if (!email) return false;
  return adminEmails().includes(email.trim().toLowerCase());
}

export async function getAdminAccess() {
  const { user } = await getViewer();
  if (!user) return { status: "anonymous" as const, user: null };
  if (!isAdminEmail(user.email)) return { status: "forbidden" as const, user };
  return { status: "ok" as const, user };
}
