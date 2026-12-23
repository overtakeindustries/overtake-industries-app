import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { listAdminReviews } from "@/lib/commerce";
import { jsonError } from "@/lib/http";

export async function GET() {
  const blocked = await denyAdminApi("reviews");
  if (blocked) return blocked;
  try {
    return NextResponse.json({ reviews: await listAdminReviews() });
  } catch (error) {
    return jsonError(error, "Could not load reviews.");
  }
}
