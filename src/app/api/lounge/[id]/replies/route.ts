import { NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { createLoungeReply } from "@/lib/lounge";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { parseId, parseLoungeReply } from "@/lib/validate";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to reply in the Lounge.", login: true }, { status: 401 });
  const limited = rateLimit(`lounge-reply:${user.id}:${clientIp(request)}`, 20, 10 * 60 * 1000);
  if (!limited.ok) return NextResponse.json({ error: "Please wait before sending another reply." }, { status: 429 });
  const postId = parseId((await params).id);
  if (!postId) return NextResponse.json({ error: "That post could not be found." }, { status: 404 });
  const parsed = parseLoungeReply(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const reply = await createLoungeReply(user.id, postId, parsed.body);
    return NextResponse.json({ ok: true, reply });
  } catch (error) {
    return jsonError(error, "Could not save that reply.");
  }
}
