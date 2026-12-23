import { NextResponse } from "next/server";
import { createReview, listApprovedReviews } from "@/lib/commerce";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const handle = new URL(request.url).searchParams.get("handle") || "";
  if (!handle) return NextResponse.json({ error: "Pick a product." }, { status: 400 });
  try {
    return NextResponse.json({ reviews: await listApprovedReviews(handle) });
  } catch (error) {
    return jsonError(error, "Could not load reviews.");
  }
}

export async function POST(request: Request) {
  const limit = rateLimit(`review:${clientIp(request)}`, 8, 10 * 60 * 1000);
  if (!limit.ok) return NextResponse.json({ error: "Please wait before sending another review." }, { status: 429 });
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to leave a review.", login: true }, { status: 401 });
  try {
    const body = await readJson(request);
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const handle = typeof record.handle === "string" ? record.handle : "";
    const productId = typeof record.productId === "string" ? record.productId : null;
    const rating = typeof record.rating === "number" ? record.rating : Number(record.rating);
    const text = typeof record.body === "string" ? record.body : "";
    const id = await createReview({ userId: user.id, productHandle: handle, productId, rating, body: text });
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    return jsonError(error, "Could not save that review.");
  }
}
