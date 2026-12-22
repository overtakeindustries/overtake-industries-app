import { NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { joinWaitlist } from "@/lib/records";
import { parseWaitlist } from "@/lib/validate";

export async function POST(request: Request) {
  const limited = rateLimit(`waitlist:${clientIp(request)}`, 8, 15 * 60 * 1000);
  if (!limited.ok) return NextResponse.json({ error: "Too many waitlist attempts. Try again later." }, { status: 429 });
  const parsed = parseWaitlist(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const viewer = await getViewer();
    const result = await joinWaitlist({
      eventId: parsed.eventId,
      userId: viewer.user?.id ?? null,
      name: viewer.user?.name || parsed.name,
      email: viewer.user?.email || parsed.email,
    });
    return NextResponse.json({
      ok: true,
      alreadyJoined: result.alreadyJoined,
      message: result.alreadyJoined ? "You're already on the waitlist for this event." : "You're on the waitlist. We'll keep your name on file if a spot opens.",
    });
  } catch (error) {
    return jsonError(error, "Could not join the waitlist.");
  }
}
