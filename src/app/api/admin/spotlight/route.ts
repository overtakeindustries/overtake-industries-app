import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { listAdminSpotlights } from "@/lib/community";
import { jsonError } from "@/lib/http";

export async function GET() {
  const blocked = await denyAdminApi("spotlight");
  if (blocked) return blocked;
  try {
    return NextResponse.json({ submissions: await listAdminSpotlights() });
  } catch (error) {
    return jsonError(error, "Could not load build submissions.");
  }
}
