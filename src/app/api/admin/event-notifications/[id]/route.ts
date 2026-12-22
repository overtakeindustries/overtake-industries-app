import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin";
import { deleteEventNotificationSubscriber } from "@/lib/db";
import { jsonError } from "@/lib/http";
import { parseId } from "@/lib/validate";

async function deny() {
  const access = await getAdminAccess();
  if (access.status === "anonymous") return NextResponse.json({ error: "Log in with an admin account." }, { status: 401 });
  if (access.status === "forbidden") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  return null;
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await deny();
  if (blocked) return blocked;
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return NextResponse.json({ error: "That subscriber could not be found." }, { status: 404 });
  try {
    await deleteEventNotificationSubscriber(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "Could not remove that subscriber.");
  }
}
