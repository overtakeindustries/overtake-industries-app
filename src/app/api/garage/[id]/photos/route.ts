import { NextResponse } from "next/server";
import { addGaragePhoto, deleteGaragePhoto, listGarageVehicles } from "@/lib/community";
import { jsonError, readJson } from "@/lib/http";
import { galleryImageOk } from "@/lib/images";
import { getViewer } from "@/lib/identity";
import { parseGaragePhoto, parseId } from "@/lib/validate";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to add a vehicle photo.", login: true }, { status: 401 });
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That vehicle could not be found." }, { status: 404 });
  const parsed = parseGaragePhoto(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (!galleryImageOk(parsed.image)) return NextResponse.json({ error: "Upload a real JPEG, PNG, WebP, or GIF photo." }, { status: 400 });
  try {
    const vehicle = await addGaragePhoto(user.id, id, parsed.image);
    return NextResponse.json({ ok: true, vehicle, vehicles: await listGarageVehicles(user.id) });
  } catch (error) {
    return jsonError(error, "Could not save that photo.");
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to update My Garage.", login: true }, { status: 401 });
  const id = parseId((await params).id);
  const imageId = parseId(new URL(request.url).searchParams.get("imageId"));
  if (!id || !imageId) return NextResponse.json({ error: "That photo could not be found." }, { status: 404 });
  try {
    const vehicle = await deleteGaragePhoto(user.id, id, imageId);
    return NextResponse.json({ ok: true, vehicle, vehicles: await listGarageVehicles(user.id) });
  } catch (error) {
    return jsonError(error, "Could not delete that photo.");
  }
}
