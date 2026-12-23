import { NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { galleryImageOk } from "@/lib/images";
import { createLoungePost, listLoungePosts } from "@/lib/lounge";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { parseId, parseLoungePost } from "@/lib/validate";

export async function GET(request: Request) {
  const before = parseId(new URL(request.url).searchParams.get("before"));
  try {
    const { user } = await getViewer();
    return NextResponse.json(await listLoungePosts(user?.id ?? null, before));
  } catch (error) {
    return jsonError(error, "Could not load the Lounge.");
  }
}

export async function POST(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to post in the Lounge.", login: true }, { status: 401 });
  const limited = rateLimit(`lounge:${user.id}:${clientIp(request)}`, 8, 10 * 60 * 1000);
  if (!limited.ok) return NextResponse.json({ error: "Please wait before publishing another Lounge post." }, { status: 429 });
  const parsed = parseLoungePost(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (parsed.image && !galleryImageOk(parsed.image)) {
    return NextResponse.json({ error: "Upload a real JPEG, PNG, WebP, or GIF photo." }, { status: 400 });
  }
  try {
    const post = await createLoungePost(user.id, { body: parsed.body, imageDataUrl: parsed.image });
    return NextResponse.json({ ok: true, post });
  } catch (error) {
    return jsonError(error, "Could not publish that post.");
  }
}
