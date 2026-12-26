import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { setAffiliationBadge } from "@/lib/affiliation-store";
import { jsonError, readJson } from "@/lib/http";
import { listAdminCustomers } from "@/lib/records";
import { parseId } from "@/lib/validate";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("customers");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That account could not be found." }, { status: 404 });
  const body = await readJson(request);
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  if (!record || !("affiliationBadge" in record)) {
    return NextResponse.json({ error: "Choose an OTI affiliation badge, or None to clear it." }, { status: 400 });
  }
  try {
    await setAffiliationBadge(id, record.affiliationBadge);
    return NextResponse.json({ ok: true, customers: await listAdminCustomers() });
  } catch (error) {
    return jsonError(error, "Could not update that affiliation badge.");
  }
}
