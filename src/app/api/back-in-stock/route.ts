import { NextResponse } from "next/server";
import { createBackInStockRequest } from "@/lib/commerce";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limit = rateLimit(`restock:${clientIp(request)}`, 8, 10 * 60 * 1000);
  if (!limit.ok) return NextResponse.json({ error: "Please wait before sending another request." }, { status: 429 });
  try {
    const { user } = await getViewer();
    const body = await readJson(request);
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    await createBackInStockRequest({
      productHandle: typeof record.handle === "string" ? record.handle : "",
      productId: typeof record.productId === "string" ? record.productId : null,
      variantId: typeof record.variantId === "string" ? record.variantId : "",
      variantTitle: typeof record.variantTitle === "string" ? record.variantTitle : "",
      email: typeof record.email === "string" ? record.email : user?.email || "",
      userId: user?.id ?? null,
    });
    return NextResponse.json({ ok: true, message: "We’ll email you if this style is available again." });
  } catch (error) {
    return jsonError(error, "Could not save that request.");
  }
}
