import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { deleteReview, updateReviewStatus } from "@/lib/commerce";
import { jsonError, readJson } from "@/lib/http";
import { parseId } from "@/lib/validate";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("reviews");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That review could not be found." }, { status: 404 });
  const body = (await readJson(request)) as { status?: unknown } | null;
  const status = body?.status === "hidden" ? "hidden" : body?.status === "approved" ? "approved" : null;
  if (!status) return NextResponse.json({ error: "Choose approve or hide." }, { status: 400 });
  try {
    await updateReviewStatus(id, status);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "Could not update that review.");
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("reviews");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That review could not be found." }, { status: 404 });
  try {
    await deleteReview(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "Could not delete that review.");
  }
}
