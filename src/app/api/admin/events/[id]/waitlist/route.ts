import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { jsonError } from "@/lib/http";
import { listWaitlist } from "@/lib/records";
import { parseId } from "@/lib/validate";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = await denyAdminApi("events");
  if (blocked) return blocked;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That event could not be found." }, { status: 404 });
  try {
    return NextResponse.json({ waitlist: await listWaitlist(id) });
  } catch (error) {
    return jsonError(error, "Could not load the waitlist.");
  }
}
