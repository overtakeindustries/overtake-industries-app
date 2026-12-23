import { NextResponse } from "next/server";
import { denyAdminApi, getAdminAccess } from "@/lib/admin";
import { createMediaItem, listAdminMedia } from "@/lib/community";
import { jsonError, readJson } from "@/lib/http";
import { galleryImageOk } from "@/lib/images";
import { parseMediaItem } from "@/lib/validate";

export async function GET() {
  const blocked = await denyAdminApi("media");
  if (blocked) return blocked;
  try {
    return NextResponse.json({ items: await listAdminMedia() });
  } catch (error) {
    return jsonError(error, "Could not load media.");
  }
}

export async function POST(request: Request) {
  const blocked = await denyAdminApi("media");
  if (blocked) return blocked;
  const access = await getAdminAccess();
  if (access.status !== "ok") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const parsed = parseMediaItem(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (parsed.kind === "photo" && parsed.image && !galleryImageOk(parsed.image)) {
    return NextResponse.json({ error: "Upload a real JPEG, PNG, WebP, or GIF photo." }, { status: 400 });
  }
  try {
    const item = await createMediaItem({
      kind: parsed.kind,
      title: parsed.title,
      caption: parsed.caption,
      imageDataUrl: parsed.image,
      videoUrl: parsed.videoUrl,
      published: parsed.published,
      ownerUserId: access.user.id,
    });
    return NextResponse.json({ ok: true, item, items: await listAdminMedia() });
  } catch (error) {
    return jsonError(error, "Could not save that media item.");
  }
}
