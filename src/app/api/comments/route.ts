import { NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { createComment, listComments } from "@/lib/lounge";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { parseCommunityComment, parseId } from "@/lib/validate";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind");
  const username = url.searchParams.get("username") || undefined;
  const spotlightId = parseId(url.searchParams.get("spotlightId")) ?? undefined;
  if (kind !== "garage" && kind !== "spotlight") {
    return NextResponse.json({ error: "Choose a garage or Build Spotlight feature." }, { status: 400 });
  }
  try {
    const { user } = await getViewer();
    const comments = await listComments(user?.id ?? null, kind, { username, spotlightId });
    return NextResponse.json({ comments });
  } catch (error) {
    return jsonError(error, "Could not load comments.");
  }
}

export async function POST(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to comment.", login: true }, { status: 401 });
  const limited = rateLimit(`comment:${user.id}:${clientIp(request)}`, 12, 10 * 60 * 1000);
  if (!limited.ok) return NextResponse.json({ error: "Please wait before sending another comment." }, { status: 429 });
  const parsed = parseCommunityComment(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const comment = await createComment(
      user.id,
      parsed.kind,
      { username: parsed.username ?? undefined, spotlightId: parsed.spotlightId ?? undefined },
      parsed.body,
    );
    return NextResponse.json({ ok: true, comment });
  } catch (error) {
    return jsonError(error, "Could not save that comment.");
  }
}
