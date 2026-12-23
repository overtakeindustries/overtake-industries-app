import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { emailConfigured } from "@/lib/email";
import { jsonError } from "@/lib/http";
import { getAdminOverview } from "@/lib/records";

export async function GET() {
  const blocked = await denyAdminApi();
  if (blocked) return blocked;
  try {
    return NextResponse.json({
      overview: await getAdminOverview(),
      shopifyConnected: false,
      emailConfigured: emailConfigured(),
    });
  } catch (error) {
    return jsonError(error, "Could not load the overview.");
  }
}
