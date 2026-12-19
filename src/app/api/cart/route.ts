import { NextResponse } from "next/server";
import { addToCart, readCart, removeCartItem, updateCartItem } from "@/lib/db";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { parseId, parseQty } from "@/lib/validate";
import type { CartSnapshot } from "@/lib/types";

function cartBody(cart: CartSnapshot, extra: Record<string, unknown> = {}) {
  return NextResponse.json({
    count: cart.count,
    subtotalCents: cart.subtotalCents,
    items: cart.items,
    ...extra,
  });
}

export async function GET() {
  const { owner } = await getViewer();
  return cartBody(await readCart(owner.userId ? { userId: owner.userId, guestToken: null } : owner));
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const variantId = parseId(record.variantId);
    const qty = parseQty(record.qty ?? 1);
    if (!variantId || !qty) return NextResponse.json({ error: "Pick a style and a quantity from 1 to 10." }, { status: 400 });
    const { owner } = await getViewer();
    const cartOwner = owner.userId ? { userId: owner.userId, guestToken: null } : owner;
    const result = await addToCart(cartOwner, variantId, qty);
    return cartBody(result.cart, { ok: true, notice: result.notice });
  } catch (error) {
    return jsonError(error, "Could not add that to the bag.");
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJson(request);
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const itemId = parseId(record.itemId);
    const qty = parseQty(record.qty);
    if (!itemId || !qty) return NextResponse.json({ error: "Quantity has to be from 1 to 10." }, { status: 400 });
    const { owner } = await getViewer();
    const cartOwner = owner.userId ? { userId: owner.userId, guestToken: null } : owner;
    return cartBody(await updateCartItem(cartOwner, itemId, qty));
  } catch (error) {
    return jsonError(error, "Could not update the bag.");
  }
}

export async function DELETE(request: Request) {
  try {
    const itemId = parseId(new URL(request.url).searchParams.get("itemId"));
    if (!itemId) return NextResponse.json({ error: "That item isn't in your bag." }, { status: 400 });
    const { owner } = await getViewer();
    const cartOwner = owner.userId ? { userId: owner.userId, guestToken: null } : owner;
    return cartBody(await removeCartItem(cartOwner, itemId));
  } catch (error) {
    return jsonError(error, "Could not update the bag.");
  }
}
