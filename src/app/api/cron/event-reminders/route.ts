import { NextResponse } from "next/server";
import { appBaseUrl } from "@/lib/app-url";
import { authorizeCron, wantsDryRun } from "@/lib/cron-auth";
import { runEventReminders } from "@/lib/event-reminders";
import { jsonError } from "@/lib/http";

export async function POST(request: Request) {
  const auth = authorizeCron(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error, configured: false }, { status: auth.status });
  try {
    const result = await runEventReminders({
      dryRun: wantsDryRun(request),
      baseUrl: appBaseUrl(request),
    });
    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error, "Could not send event reminders.");
  }
}
