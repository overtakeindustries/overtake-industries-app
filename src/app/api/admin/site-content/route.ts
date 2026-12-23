import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { jsonError, readJson } from "@/lib/http";
import { getSiteContent, saveSiteContent } from "@/lib/records";
import { parseSiteContent } from "@/lib/validate";

export async function GET() {
  const blocked = await denyAdminApi("content");
  if (blocked) return blocked;
  try {
    return NextResponse.json({ content: await getSiteContent() });
  } catch (error) {
    return jsonError(error, "Could not load site content.");
  }
}

export async function PUT(request: Request) {
  const blocked = await denyAdminApi("content");
  if (blocked) return blocked;
  const parsed = parseSiteContent(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, content: await saveSiteContent(parsed.content) });
  } catch (error) {
    return jsonError(error, "Could not save site content.");
  }
}
