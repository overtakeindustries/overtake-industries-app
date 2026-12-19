import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin";
import { deleteEvent, updateEvent } from "@/lib/db";
import { jsonError, readJson } from "@/lib/http";
import { parseEvent, parseId } from "@/lib/validate";

async function deny() {
  const access = await getAdminAccess();
  if (access.status === "anonymous") return NextResponse.json({ error: "Log in with an admin account." }, { status: 401 });
  if (access.status === "forbidden") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  return null;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await deny();
  if (blocked) return blocked;
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return NextResponse.json({ error: "That event could not be found." }, { status: 404 });
  const parsed = parseEvent(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const event = await updateEvent(id, parsed.event);
    return NextResponse.json({ ok: true, event });
  } catch (error) {
    return jsonError(error, "Could not update that event.");
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await deny();
  if (blocked) return blocked;
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return NextResponse.json({ error: "That event could not be found." }, { status: 404 });
  try {
    await deleteEvent(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "Could not delete that event.");
  }
}
