import { NextResponse } from "next/server";
import { readShopCart } from "@/lib/shop-cart";

export async function GET(request: Request) {
  const cart = await readShopCart();
  if (cart.checkoutUrl && cart.items.length > 0) {
    return NextResponse.redirect(cart.checkoutUrl);
  }
  return NextResponse.redirect(new URL("/cart", request.url));
}

export async function POST() {
  const cart = await readShopCart();
  if (cart.checkoutUrl && cart.items.length > 0) {
    return NextResponse.json({ ok: true, checkoutUrl: cart.checkoutUrl });
  }
  return NextResponse.json({ error: "Your bag is empty." }, { status: 400 });
}
