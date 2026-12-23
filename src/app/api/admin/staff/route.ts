import { NextResponse } from "next/server";
import { denyAdminApi, getAdminAccess } from "@/lib/admin";
import { jsonError, readJson } from "@/lib/http";
import { assignStaffRole, listStaffAccounts, removeStaffRole } from "@/lib/staff";
import { parseId, parseStaffRole } from "@/lib/validate";

export async function GET() {
  const blocked = await denyAdminApi("staff");
  if (blocked) return blocked;
  try {
    return NextResponse.json({ staff: await listStaffAccounts() });
  } catch (error) {
    return jsonError(error, "Could not load staff accounts.");
  }
}

export async function POST(request: Request) {
  const blocked = await denyAdminApi("staff");
  if (blocked) return blocked;
  const access = await getAdminAccess();
  if (access.status !== "ok") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const parsed = parseStaffRole(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const staff = await assignStaffRole({ email: parsed.email, role: parsed.role, actorId: access.user.id });
    return NextResponse.json({ ok: true, staff });
  } catch (error) {
    return jsonError(error, "Could not save that staff role.");
  }
}

export async function DELETE(request: Request) {
  const blocked = await denyAdminApi("staff");
  if (blocked) return blocked;
  const userId = parseId(new URL(request.url).searchParams.get("userId"));
  if (!userId) return NextResponse.json({ error: "That staff account could not be found." }, { status: 404 });
  try {
    return NextResponse.json({ ok: true, staff: await removeStaffRole(userId) });
  } catch (error) {
    return jsonError(error, "Could not remove that staff role.");
  }
}
