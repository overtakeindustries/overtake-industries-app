import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { jsonError, readJson } from "@/lib/http";
import { deleteContactSubmission, updateContactSubmission } from "@/lib/records";
import { parseId } from "@/lib/validate";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("inquiries");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That inquiry could not be found." }, { status: 404 });
  const body = (await readJson(request)) as { read?: unknown; resolved?: unknown } | null;
  try {
    await updateContactSubmission(id, {
      read: body?.read === true,
      resolved: typeof body?.resolved === "boolean" ? body.resolved : undefined,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "Could not update that inquiry.");
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("inquiries");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That inquiry could not be found." }, { status: 404 });
  try {
    await deleteContactSubmission(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "Could not delete that inquiry.");
  }
}
