import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin";
import { getUserProfile, updateUserProfile } from "@/lib/community";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { parseProfile } from "@/lib/validate";

export async function GET() {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to see your profile.", login: true }, { status: 401 });
  try {
    const profile = await getUserProfile(user.id);
    if (!profile) return NextResponse.json({ error: "That account could not be found." }, { status: 404 });
    return NextResponse.json({ profile });
  } catch (error) {
    return jsonError(error, "Could not load the profile.");
  }
}

export async function PUT(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to update your profile.", login: true }, { status: 401 });
  const access = await getAdminAccess();
  const parsed = parseProfile(await readJson(request), { isOwner: access.role === "owner" });
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const profile = await updateUserProfile(user.id, parsed);
    return NextResponse.json({ ok: true, profile });
  } catch (error) {
    return jsonError(error, "Could not save the profile.");
  }
}
