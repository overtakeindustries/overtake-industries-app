import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { listAdminSpotlights, moderateBuildSubmission } from "@/lib/community";
import { jsonError, readJson } from "@/lib/http";
import { parseId, parseSpotlightModeration } from "@/lib/validate";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("spotlight");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That build could not be found." }, { status: 404 });
  const parsed = parseSpotlightModeration(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const submission = await moderateBuildSubmission(id, parsed);
    return NextResponse.json({ ok: true, submission, submissions: await listAdminSpotlights() });
  } catch (error) {
    return jsonError(error, "Could not update that build.");
  }
}
