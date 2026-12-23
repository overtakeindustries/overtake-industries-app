import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { createEvent, listAdminEvents } from "@/lib/db";
import { jsonError, readJson } from "@/lib/http";
import { flyerOk } from "@/lib/images";
import { parseEvent } from "@/lib/validate";

export async function GET() {
  const blocked = await denyAdminApi("events");
  if (blocked) return blocked;
  try {
    return NextResponse.json({ events: await listAdminEvents() });
  } catch (error) {
    return jsonError(error, "Could not load events.");
  }
}

export async function POST(request: Request) {
  const blocked = await denyAdminApi("events");
  if (blocked) return blocked;
  const parsed = parseEvent(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (parsed.event.flyer && !flyerOk(parsed.event.flyer)) {
    return NextResponse.json({ error: "Use a flyer image URL, a site path, or a real photo under about 1 MB." }, { status: 400 });
  }
  try {
    const event = await createEvent(parsed.event);
    return NextResponse.json({ ok: true, event });
  } catch (error) {
    return jsonError(error, "Could not create that event.");
  }
}
