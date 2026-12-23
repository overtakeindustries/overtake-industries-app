import { NextResponse } from "next/server";
import { createGarageVehicle, listGarageVehicles } from "@/lib/community";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { parseGarageVehicle } from "@/lib/validate";

export async function GET() {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to open My Garage.", login: true }, { status: 401 });
  try {
    return NextResponse.json({ vehicles: await listGarageVehicles(user.id) });
  } catch (error) {
    return jsonError(error, "Could not load My Garage.");
  }
}

export async function POST(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to add a vehicle.", login: true }, { status: 401 });
  const parsed = parseGarageVehicle(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const vehicle = await createGarageVehicle(user.id, parsed);
    return NextResponse.json({ ok: true, vehicle, vehicles: await listGarageVehicles(user.id) });
  } catch (error) {
    return jsonError(error, "Could not save that vehicle.");
  }
}
