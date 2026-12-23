import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { jsonError, readJson } from "@/lib/http";
import { lookupCheckin, recordCheckin } from "@/lib/records";
import { parseCheckinToken } from "@/lib/validate";

export async function POST(request: Request) {
  const blocked = await denyAdminApi("events");
  if (blocked) return blocked;
  const body = (await readJson(request)) as { token?: unknown; confirm?: unknown } | null;
  const token = parseCheckinToken(body?.token);
  if (!token) return NextResponse.json({ error: "Enter a valid check-in token." }, { status: 400 });
  try {
    if (body?.confirm === true) {
      const result = await recordCheckin(token);
      return NextResponse.json({ ok: true, pass: result });
    }
    const pass = await lookupCheckin(token);
    if (!pass) return NextResponse.json({ error: "That check-in pass could not be found." }, { status: 404 });
    return NextResponse.json({ ok: true, pass });
  } catch (error) {
    return jsonError(error, "Could not verify that pass.");
  }
}
