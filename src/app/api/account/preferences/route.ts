import { NextResponse } from "next/server";
import { updateNotificationPreferences } from "@/lib/community";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { parseNotificationPreferences } from "@/lib/validate";

export async function PUT(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to update preferences.", login: true }, { status: 401 });
  const parsed = parseNotificationPreferences(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const profile = await updateNotificationPreferences(user.id, parsed);
    return NextResponse.json({ ok: true, profile });
  } catch (error) {
    return jsonError(error, "Could not save notification preferences.");
  }
}
