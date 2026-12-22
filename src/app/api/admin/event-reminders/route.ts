import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin";
import { appBaseUrl } from "@/lib/app-url";
import { reminderStatus, runEventReminders } from "@/lib/event-reminders";
import { jsonError, readJson } from "@/lib/http";

async function deny() {
  const access = await getAdminAccess();
  if (access.status === "anonymous") return NextResponse.json({ error: "Log in with an admin account." }, { status: 401 });
  if (access.status === "forbidden") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  return null;
}

export async function GET() {
  const blocked = await deny();
  if (blocked) return blocked;
  try {
    return NextResponse.json(await reminderStatus());
  } catch (error) {
    return jsonError(error, "Could not load event reminder status.");
  }
}

export async function POST(request: Request) {
  const blocked = await deny();
  if (blocked) return blocked;
  const body = (await readJson(request)) as { dryRun?: unknown } | null;
  const dryRun = body?.dryRun === true || body?.dryRun === 1 || body?.dryRun === "1";
  try {
    const result = await runEventReminders({
      dryRun,
      baseUrl: appBaseUrl(request),
    });
    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error, "Could not run event reminders.");
  }
}
