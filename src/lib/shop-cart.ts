import "server-only";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SHOPIFY_CART_COOKIE, requestProtocol, shopifyCartCookieOptions } from "./cookies";
import { emptyShopCart } from "./shopify-map";
import {
  addShopifyCartLines,
  createShopifyCart,
  getShopifyCart,
  isShopifyConfigured,
  removeShopifyCartLine,
  ShopifyError,
  updateShopifyCartLine,
} from "./shopify";
import type { ShopCart } from "./types";

export async function readShopifyCartCookie() {
  const jar = await cookies();
  return jar.get(SHOPIFY_CART_COOKIE)?.value?.trim() || null;
}

export async function readShopCart(): Promise<ShopCart> {
  if (!isShopifyConfigured()) return emptyShopCart();
  return getShopifyCart(await readShopifyCartCookie());
}

export function applyCartCookie(response: NextResponse, request: Request, cartId: string | null) {
  const protocol = requestProtocol(request);
  if (!cartId) {
    response.cookies.set(SHOPIFY_CART_COOKIE, "", { ...shopifyCartCookieOptions(protocol), maxAge: 0 });
    return response;
  }
  response.cookies.set(SHOPIFY_CART_COOKIE, cartId, shopifyCartCookieOptions(protocol));
  return response;
}

export function cartJson(cart: ShopCart, extra: Record<string, unknown> = {}) {
  return {
    configured: cart.configured,
    count: cart.count,
    subtotalCents: cart.subtotalCents,
    currencyCode: cart.currencyCode,
    checkoutUrl: cart.checkoutUrl,
    items: cart.items,
    ...extra,
  };
}

function requireShopify() {
  if (!isShopifyConfigured()) throw new ShopifyError(503, "Checkout is not connected yet.");
}

export async function addToShopCart(merchandiseId: string, qty: number) {
  requireShopify();
  const currentId = await readShopifyCartCookie();
  if (!currentId) return createShopifyCart(merchandiseId, qty);
  const current = await getShopifyCart(currentId);
  if (!current.id) return createShopifyCart(merchandiseId, qty);
  const existing = current.items.find((item) => item.merchandiseId === merchandiseId);
  if (existing) {
    const nextQty = Math.min(10, existing.qty + qty);
    return updateShopifyCartLine(current.id, existing.lineId, nextQty);
  }
  return addShopifyCartLines(current.id, merchandiseId, qty);
}

export async function updateShopCartLine(lineId: string, qty: number) {
  requireShopify();
  const currentId = await readShopifyCartCookie();
  if (!currentId) throw new ShopifyError(404, "That item isn't in your bag.");
  if (qty < 1) return removeShopifyCartLine(currentId, lineId);
  return updateShopifyCartLine(currentId, lineId, Math.min(10, qty));
}

export async function removeShopCartLine(lineId: string) {
  requireShopify();
  const currentId = await readShopifyCartCookie();
  if (!currentId) throw new ShopifyError(404, "That item isn't in your bag.");
  return removeShopifyCartLine(currentId, lineId);
}
