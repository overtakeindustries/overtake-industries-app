import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { listBackInStockRequests } from "@/lib/commerce";
import { jsonError } from "@/lib/http";

export async function GET() {
  const blocked = await denyAdminApi("restock");
  if (blocked) return blocked;
  try {
    return NextResponse.json({ requests: await listBackInStockRequests() });
  } catch (error) {
    return jsonError(error, "Could not load restock requests.");
  }
}
