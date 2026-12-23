import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { jsonError } from "@/lib/http";
import { listAdminCustomers } from "@/lib/records";

export async function GET() {
  const blocked = await denyAdminApi("customers");
  if (blocked) return blocked;
  try {
    return NextResponse.json({ customers: await listAdminCustomers() });
  } catch (error) {
    return jsonError(error, "Could not load customers.");
  }
}
