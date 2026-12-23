import { NextResponse } from "next/server";
import { denyAdminApi, getAdminAccess } from "@/lib/admin";
import { jsonError, readJson } from "@/lib/http";
import { findMemberIdForModeration, listAdminModeration, moderateCommunity } from "@/lib/lounge";
import { parseModerationAction } from "@/lib/validate";

export async function GET() {
  const blocked = await denyAdminApi("moderation");
  if (blocked) return blocked;
  try {
    return NextResponse.json(await listAdminModeration());
  } catch (error) {
    return jsonError(error, "Could not load community moderation.");
  }
}

export async function PATCH(request: Request) {
  const blocked = await denyAdminApi("moderation");
  if (blocked) return blocked;
  const parsed = parseModerationAction(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const access = await getAdminAccess();
    if (access.status !== "ok" || !access.user) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
    let userId = parsed.userId;
    if ((parsed.action === "mute" || parsed.action === "unmute") && !userId && parsed.query) {
      userId = await findMemberIdForModeration(parsed.query);
      if (!userId) return NextResponse.json({ error: "That member could not be found." }, { status: 404 });
    }
    const snapshot = await moderateCommunity(access.user.id, { action: parsed.action, id: parsed.id ?? undefined, userId: userId ?? undefined });
    return NextResponse.json({ ok: true, ...snapshot });
  } catch (error) {
    return jsonError(error, "Could not update community moderation.");
  }
}
