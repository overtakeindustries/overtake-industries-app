import "server-only";

import { NextResponse } from "next/server";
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

export async function denyAdminApi() {
  const access = await getAdminAccess();
  if (access.status === "anonymous") return NextResponse.json({ error: "Log in with an admin account." }, { status: 401 });
  if (access.status === "forbidden") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  return null;
}
