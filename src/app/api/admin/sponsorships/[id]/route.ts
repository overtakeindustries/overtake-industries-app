import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { jsonError, readJson } from "@/lib/http";
import { listSponsorshipApplications, updateSponsorshipApplication } from "@/lib/records";
import { parseId, parseSponsorshipReview } from "@/lib/validate";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("inquiries");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That sponsorship application could not be found." }, { status: 404 });
  const parsed = parseSponsorshipReview(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    await updateSponsorshipApplication(id, { status: parsed.status, adminNotes: parsed.adminNotes });
    return NextResponse.json({ ok: true, applications: await listSponsorshipApplications() });
  } catch (error) {
    return jsonError(error, "Could not update that sponsorship application.");
  }
}
