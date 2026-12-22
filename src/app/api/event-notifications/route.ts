import { NextResponse } from "next/server";
import { subscribeToEventNotifications } from "@/lib/db";
import { jsonError, readJson } from "@/lib/http";
import { parseNotificationEmail } from "@/lib/validate";

export async function POST(request: Request) {
  const parsed = parseNotificationEmail(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const result = await subscribeToEventNotifications(parsed.email);
    return NextResponse.json({
      ok: true,
      alreadySubscribed: result.alreadySubscribed,
    });
  } catch (error) {
    return jsonError(error, "Could not save that email.");
  }
}
