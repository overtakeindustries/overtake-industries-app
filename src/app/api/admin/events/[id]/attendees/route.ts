import { NextResponse } from "next/server";
import { denyAdminApi, getAdminAccess } from "@/lib/admin";
import { listEventAttendees } from "@/lib/db";
import { jsonError } from "@/lib/http";
import { parseId } from "@/lib/validate";

async function deny() {
  const blocked = await denyAdminApi("events");
  if (blocked) return blocked;
  const access = await getAdminAccess();
  if (access.status !== "ok") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  return null;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await deny();
  if (blocked) return blocked;
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return NextResponse.json({ error: "That event could not be found." }, { status: 404 });
  try {
    return NextResponse.json({ attendees: await listEventAttendees(id) });
  } catch (error) {
    return jsonError(error, "Could not load attendees.");
  }
}
