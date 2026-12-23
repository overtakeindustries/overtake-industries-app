import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { deleteMediaItem, listAdminMedia, updateMediaItem } from "@/lib/community";
import { jsonError, readJson } from "@/lib/http";
import { parseId } from "@/lib/validate";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("media");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That media item could not be found." }, { status: 404 });
  const body = await readJson(request);
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  try {
    const item = await updateMediaItem(id, {
      title: typeof record.title === "string" ? record.title.trim() : undefined,
      caption: typeof record.caption === "string" ? record.caption.trim() || null : undefined,
      published: typeof record.published === "boolean" ? record.published : undefined,
      videoUrl: typeof record.videoUrl === "string" ? record.videoUrl.trim() || null : undefined,
    });
    return NextResponse.json({ ok: true, item, items: await listAdminMedia() });
  } catch (error) {
    return jsonError(error, "Could not update that media item.");
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("media");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That media item could not be found." }, { status: 404 });
  try {
    await deleteMediaItem(id);
    return NextResponse.json({ ok: true, items: await listAdminMedia() });
  } catch (error) {
    return jsonError(error, "Could not delete that media item.");
  }
}
