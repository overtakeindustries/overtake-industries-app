import { NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { countUnreadMessages, listInbox, sendDirectMessage } from "@/lib/lounge";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { parseDirectMessage } from "@/lib/validate";

export async function GET() {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to open Direct Messages.", login: true }, { status: 401 });
  try {
    const [threads, unread] = await Promise.all([listInbox(user.id), countUnreadMessages(user.id)]);
    return NextResponse.json({ threads, unread });
  } catch (error) {
    return jsonError(error, "Could not load Direct Messages.");
  }
}

export async function POST(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to send a Direct Message.", login: true }, { status: 401 });
  const limited = rateLimit(`dm:${user.id}:${clientIp(request)}`, 30, 10 * 60 * 1000);
  if (!limited.ok) return NextResponse.json({ error: "Please wait before sending another message." }, { status: 429 });
  const parsed = parseDirectMessage(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const sent = await sendDirectMessage(user.id, {
      threadId: parsed.threadId ?? undefined,
      username: parsed.username ?? undefined,
      body: parsed.body,
    });
    return NextResponse.json({ ok: true, ...sent });
  } catch (error) {
    return jsonError(error, "Could not send that message.");
  }
}
