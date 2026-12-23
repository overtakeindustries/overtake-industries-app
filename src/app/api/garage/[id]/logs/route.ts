import { NextResponse } from "next/server";
import { addGarageLog, deleteGarageLog, listGarageVehicles } from "@/lib/community";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { parseGarageLog, parseId } from "@/lib/validate";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to add a build log.", login: true }, { status: 401 });
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That vehicle could not be found." }, { status: 404 });
  const parsed = parseGarageLog(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const vehicle = await addGarageLog(user.id, id, parsed);
    return NextResponse.json({ ok: true, vehicle, vehicles: await listGarageVehicles(user.id) });
  } catch (error) {
    return jsonError(error, "Could not save that build log.");
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to update My Garage.", login: true }, { status: 401 });
  const id = parseId((await params).id);
  const logId = parseId(new URL(request.url).searchParams.get("logId"));
  if (!id || !logId) return NextResponse.json({ error: "That build log could not be found." }, { status: 404 });
  try {
    const vehicle = await deleteGarageLog(user.id, id, logId);
    return NextResponse.json({ ok: true, vehicle, vehicles: await listGarageVehicles(user.id) });
  } catch (error) {
    return jsonError(error, "Could not delete that build log.");
  }
}
