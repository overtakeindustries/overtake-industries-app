import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { jsonError, readJson } from "@/lib/http";
import { galleryImageOk } from "@/lib/images";
import { addGalleryImage, deleteGalleryImage, listGalleryImages } from "@/lib/records";
import { parseGalleryImage, parseId } from "@/lib/validate";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("events");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That event could not be found." }, { status: 404 });
  try {
    return NextResponse.json({ images: await listGalleryImages(id) });
  } catch (error) {
    return jsonError(error, "Could not load the gallery.");
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("events");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That event could not be found." }, { status: 404 });
  const parsed = parseGalleryImage(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (!galleryImageOk(parsed.image)) return NextResponse.json({ error: "Upload a real JPEG, PNG, WebP, or GIF photo." }, { status: 400 });
  try {
    await addGalleryImage(id, parsed.image, parsed.caption);
    return NextResponse.json({ ok: true, images: await listGalleryImages(id) });
  } catch (error) {
    return jsonError(error, "Could not save that photo.");
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("events");
  if (blocked) return blocked;
  const eventId = parseId((await params).id);
  const imageId = parseId(new URL(request.url).searchParams.get("imageId"));
  if (!eventId || !imageId) return NextResponse.json({ error: "That photo could not be found." }, { status: 404 });
  try {
    await deleteGalleryImage(imageId);
    return NextResponse.json({ ok: true, images: await listGalleryImages(eventId) });
  } catch (error) {
    return jsonError(error, "Could not delete that photo.");
  }
}
