import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { jsonError, readJson } from "@/lib/http";
import { listVendorApplications, updateVendorApplication } from "@/lib/records";
import { parseId } from "@/lib/validate";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("events");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That event could not be found." }, { status: 404 });
  try {
    return NextResponse.json({ applications: await listVendorApplications(id) });
  } catch (error) {
    return jsonError(error, "Could not load vendor applications.");
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("events");
  if (blocked) return blocked;
  const eventId = parseId((await params).id);
  if (!eventId) return NextResponse.json({ error: "That event could not be found." }, { status: 404 });
  const body = (await readJson(request)) as { applicationId?: unknown; status?: unknown } | null;
  const applicationId = parseId(body?.applicationId);
  const status = typeof body?.status === "string" ? body.status : "";
  if (!applicationId || !["pending", "approved", "declined"].includes(status)) {
    return NextResponse.json({ error: "Choose a vendor application and a status." }, { status: 400 });
  }
  try {
    await updateVendorApplication(applicationId, status);
    return NextResponse.json({ ok: true, applications: await listVendorApplications(eventId) });
  } catch (error) {
    return jsonError(error, "Could not update that vendor application.");
  }
}
