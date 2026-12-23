import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { deleteBackInStockRequest } from "@/lib/commerce";
import { jsonError } from "@/lib/http";
import { parseId } from "@/lib/validate";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("restock");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That request could not be found." }, { status: 404 });
  try {
    await deleteBackInStockRequest(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "Could not delete that request.");
  }
}
