import { NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/http";
import { addToShopCart, applyCartCookie, cartJson, readShopCart, removeShopCartLine, updateShopCartLine } from "@/lib/shop-cart";
import { parseQty } from "@/lib/validate";

function merchandiseId(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function lineId(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

export async function GET() {
  return NextResponse.json(cartJson(await readShopCart()));
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const id = merchandiseId(record.merchandiseId);
    const qty = parseQty(record.qty ?? 1);
    if (!id || !qty) return NextResponse.json({ error: "Pick a style and a quantity from 1 to 10." }, { status: 400 });
    const cart = await addToShopCart(id, qty);
    return applyCartCookie(NextResponse.json(cartJson(cart, { ok: true })), request, cart.id);
  } catch (error) {
    return jsonError(error, "Could not add that to the bag.");
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJson(request);
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const id = lineId(record.lineId);
    const qty = parseQty(record.qty);
    if (!id || !qty) return NextResponse.json({ error: "Quantity has to be from 1 to 10." }, { status: 400 });
    const cart = await updateShopCartLine(id, qty);
    return applyCartCookie(NextResponse.json(cartJson(cart)), request, cart.id);
  } catch (error) {
    return jsonError(error, "Could not update the bag.");
  }
}

export async function DELETE(request: Request) {
  try {
    const id = lineId(new URL(request.url).searchParams.get("lineId"));
    if (!id) return NextResponse.json({ error: "That item isn't in your bag." }, { status: 400 });
    const cart = await removeShopCartLine(id);
    return applyCartCookie(NextResponse.json(cartJson(cart)), request, cart.id);
  } catch (error) {
    return jsonError(error, "Could not update the bag.");
  }
}
