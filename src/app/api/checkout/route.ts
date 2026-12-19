import { NextResponse } from "next/server";
import { placeOrder } from "@/lib/db";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { describePayment, startExternalPayment } from "@/lib/payments";
import { parseCheckout } from "@/lib/validate";

export async function POST(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to save an order request.", login: true }, { status: 401 });
  const parsed = parseCheckout(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const origin = new URL(request.url).origin;
    const order = await placeOrder(user.id, parsed.contact, describePayment());
    const external = await startExternalPayment({
      orderPublicId: order.publicId,
      amountCents: order.subtotalCents,
      currency: "usd",
      customerEmail: parsed.contact.email,
      successUrl: `${origin}/orders/${order.publicId}`,
      cancelUrl: `${origin}/checkout`,
    });
    return NextResponse.json({ ok: true, publicId: order.publicId, redirectUrl: external?.url ?? null });
  } catch (error) {
    return jsonError(error, "Could not save the order request.");
  }
}
