import { NextResponse } from "next/server";
import { StoreError } from "./db";
import { ShopifyError } from "./shopify";

export function jsonError(error: unknown, fallback = "Something went wrong. Try again.") {
  if (error instanceof StoreError || error instanceof ShopifyError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof Error && (error.name === "StoreError" || error.name === "ShopifyError") && "status" in error) {
    const status = Number((error as Error & { status: number }).status) || 400;
    return NextResponse.json({ error: error.message }, { status });
  }
  console.error(error);
  return NextResponse.json({ error: fallback }, { status: 500 });
}

export async function readJson(request: Request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
