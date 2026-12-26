import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { jsonError } from "@/lib/http";
import { listSponsorshipApplications } from "@/lib/records";

export async function GET(request: Request) {
  const blocked = await denyAdminApi("inquiries");
  if (blocked) return blocked;
  try {
    const params = new URL(request.url).searchParams;
    const status = params.get("status") || undefined;
    const tier = params.get("tier") || undefined;
    return NextResponse.json({ applications: await listSponsorshipApplications({ status, tier }) });
  } catch (error) {
    return jsonError(error, "Could not load sponsorship applications.");
  }
}
