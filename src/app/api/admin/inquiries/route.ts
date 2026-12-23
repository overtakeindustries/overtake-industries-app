import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { jsonError } from "@/lib/http";
import { listContactSubmissions } from "@/lib/records";

export async function GET(request: Request) {
  const blocked = await denyAdminApi("inquiries");
  if (blocked) return blocked;
  try {
    const category = new URL(request.url).searchParams.get("category") || undefined;
    return NextResponse.json({ inquiries: await listContactSubmissions(category) });
  } catch (error) {
    return jsonError(error, "Could not load inquiries.");
  }
}
