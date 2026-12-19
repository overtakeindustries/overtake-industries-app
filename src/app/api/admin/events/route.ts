import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin";
import { createEvent, listAdminEvents } from "@/lib/db";
import { jsonError, readJson } from "@/lib/http";
import { parseEvent } from "@/lib/validate";

async function deny() {
  const access = await getAdminAccess();
  if (access.status === "anonymous") return NextResponse.json({ error: "Log in with an admin account." }, { status: 401 });
  if (access.status === "forbidden") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  return null;
}

export async function GET() {
  const blocked = await deny();
  if (blocked) return blocked;
  try {
    return NextResponse.json({ events: await listAdminEvents() });
  } catch (error) {
    return jsonError(error, "Could not load events.");
  }
}

export async function POST(request: Request) {
  const blocked = await deny();
  if (blocked) return blocked;
  const parsed = parseEvent(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const event = await createEvent(parsed.event);
    return NextResponse.json({ ok: true, event });
  } catch (error) {
    return jsonError(error, "Could not create that event.");
  }
}
