import { NextResponse } from "next/server";
import { denyAdminApi } from "@/lib/admin";
import { getAnalyticsSettings, saveAnalyticsSettings } from "@/lib/community";
import { jsonError, readJson } from "@/lib/http";
import { listFeatureFlags, setFeatureFlag } from "@/lib/staff";
import { parseAnalyticsSettings, parseFeatureFlag } from "@/lib/validate";

export async function GET() {
  const blocked = await denyAdminApi("settings");
  if (blocked) return blocked;
  try {
    return NextResponse.json({ analytics: await getAnalyticsSettings(), flags: await listFeatureFlags() });
  } catch (error) {
    return jsonError(error, "Could not load settings.");
  }
}

export async function PUT(request: Request) {
  const blocked = await denyAdminApi("settings");
  if (blocked) return blocked;
  const body = await readJson(request);
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  try {
    if (record.flag) {
      const parsedFlag = parseFeatureFlag(record.flag);
      if (!parsedFlag.ok) return NextResponse.json({ error: parsedFlag.error }, { status: 400 });
      const flags = await setFeatureFlag(parsedFlag.key, parsedFlag.enabled);
      return NextResponse.json({ ok: true, analytics: await getAnalyticsSettings(), flags });
    }
    const parsed = parseAnalyticsSettings(record);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const analytics = await saveAnalyticsSettings(parsed);
    return NextResponse.json({ ok: true, analytics, flags: await listFeatureFlags() });
  } catch (error) {
    return jsonError(error, "Could not save settings.");
  }
}
