import "server-only";

import { NextResponse } from "next/server";
import { getViewer } from "./identity";
import { getStaffRole, roleHasPermission } from "./staff";
import type { StaffPermission, StaffRole } from "./types";

export { adminEmails, isAdminEmail } from "./admin-emails";

export async function getAdminAccess() {
  const { user } = await getViewer();
  if (!user) return { status: "anonymous" as const, user: null, role: null as StaffRole | null };
  const role = await getStaffRole(user);
  if (!role) return { status: "forbidden" as const, user, role: null };
  return { status: "ok" as const, user, role };
}

export async function denyAdminApi(permission: StaffPermission = "dashboard") {
  const access = await getAdminAccess();
  if (access.status === "anonymous") return NextResponse.json({ error: "Log in with an admin account." }, { status: 401 });
  if (access.status === "forbidden" || !access.role) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  if (!roleHasPermission(access.role, permission)) {
    return NextResponse.json({ error: "You do not have permission for that admin action." }, { status: 403 });
  }
  return null;
}
