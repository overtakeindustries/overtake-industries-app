import { NextResponse } from "next/server";
import { deleteGarageVehicle, getGarageVehicle, listGarageVehicles, updateGarageVehicle } from "@/lib/community";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { parseGarageVehicle, parseId } from "@/lib/validate";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to open My Garage.", login: true }, { status: 401 });
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That vehicle could not be found." }, { status: 404 });
  try {
    const vehicle = await getGarageVehicle(user.id, id);
    if (!vehicle) return NextResponse.json({ error: "That vehicle could not be found." }, { status: 404 });
    return NextResponse.json({ vehicle });
  } catch (error) {
    return jsonError(error, "Could not load that vehicle.");
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to update My Garage.", login: true }, { status: 401 });
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That vehicle could not be found." }, { status: 404 });
  const parsed = parseGarageVehicle(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const vehicle = await updateGarageVehicle(user.id, id, parsed);
    return NextResponse.json({ ok: true, vehicle, vehicles: await listGarageVehicles(user.id) });
  } catch (error) {
    return jsonError(error, "Could not update that vehicle.");
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to update My Garage.", login: true }, { status: 401 });
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That vehicle could not be found." }, { status: 404 });
  try {
    await deleteGarageVehicle(user.id, id);
    return NextResponse.json({ ok: true, vehicles: await listGarageVehicles(user.id) });
  } catch (error) {
    return jsonError(error, "Could not delete that vehicle.");
  }
}
