import { NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { createReport } from "@/lib/lounge";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { parseCommunityReport } from "@/lib/validate";

export async function POST(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to send a report.", login: true }, { status: 401 });
  const limited = rateLimit(`report:${user.id}:${clientIp(request)}`, 8, 10 * 60 * 1000);
  if (!limited.ok) return NextResponse.json({ error: "Please wait before sending another report." }, { status: 429 });
  const parsed = parseCommunityReport(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const id = await createReport(user.id, parsed);
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    return jsonError(error, "Could not send that report.");
  }
}
