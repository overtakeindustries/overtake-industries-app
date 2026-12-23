import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { emailConfigured } from "@/lib/email";
import { jsonError } from "@/lib/http";
import { getAdminOverview } from "@/lib/records";
import { isShopifyConfigured } from "@/lib/shopify";

export async function GET() {
  const blocked = await denyAdminApi("dashboard");
  if (blocked) return blocked;
  try {
    return NextResponse.json({
      overview: await getAdminOverview(),
      shopifyConnected: isShopifyConfigured(),
      emailConfigured: emailConfigured(),
    });
  } catch (error) {
    return jsonError(error, "Could not load the overview.");
  }
}
