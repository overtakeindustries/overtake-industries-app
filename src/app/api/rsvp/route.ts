import { NextResponse } from "next/server";
import { setRsvp } from "@/lib/db";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { parseRsvp } from "@/lib/validate";

export async function POST(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to save an RSVP.", login: true }, { status: 401 });
  const parsed = parseRsvp(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const status = await setRsvp(user.id, parsed.eventId, parsed.status);
    return NextResponse.json({ ok: true, status, waitlist: false });
  } catch (error) {
    if (error instanceof Error && error.message.includes("waitlist")) {
      return NextResponse.json({ error: error.message, waitlist: true }, { status: 409 });
    }
    return jsonError(error, "Could not save that RSVP.");
  }
}
