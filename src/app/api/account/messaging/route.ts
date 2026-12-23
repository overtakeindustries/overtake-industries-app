import { NextResponse } from "next/server";
import { getUserProfile, updateMessagingPreferences } from "@/lib/community";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { blockMember, listBlocks, unblockMember } from "@/lib/lounge";
import { parseBlockMember, parseMessagingPreferences } from "@/lib/validate";

export async function GET() {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to manage messaging.", login: true }, { status: 401 });
  try {
    const profile = await getUserProfile(user.id);
    if (!profile) return NextResponse.json({ error: "That account could not be found." }, { status: 404 });
    return NextResponse.json({ acceptsDms: profile.acceptsDms, blocks: await listBlocks(user.id) });
  } catch (error) {
    return jsonError(error, "Could not load messaging settings.");
  }
}

export async function PUT(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to manage messaging.", login: true }, { status: 401 });
  const parsed = parseMessagingPreferences(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const profile = await updateMessagingPreferences(user.id, parsed.acceptsDms);
    return NextResponse.json({ ok: true, profile, blocks: await listBlocks(user.id) });
  } catch (error) {
    return jsonError(error, "Could not save messaging preferences.");
  }
}

export async function POST(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to block a member.", login: true }, { status: 401 });
  const parsed = parseBlockMember(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, blocks: await blockMember(user.id, parsed.username) });
  } catch (error) {
    return jsonError(error, "Could not block that member.");
  }
}

export async function DELETE(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to unblock a member.", login: true }, { status: 401 });
  const parsed = parseBlockMember(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, blocks: await unblockMember(user.id, parsed.username) });
  } catch (error) {
    return jsonError(error, "Could not unblock that member.");
  }
}
