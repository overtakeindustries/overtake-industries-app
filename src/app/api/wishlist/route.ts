import { NextResponse } from "next/server";
import { addWishlistItem, listWishlist, removeWishlistItem } from "@/lib/commerce";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";

export async function GET() {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to see saved merchandise.", login: true }, { status: 401 });
  try {
    return NextResponse.json({ items: await listWishlist(user.id) });
  } catch (error) {
    return jsonError(error, "Could not load saved merchandise.");
  }
}

export async function POST(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to save merchandise.", login: true }, { status: 401 });
  try {
    const body = await readJson(request);
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const handle = typeof record.handle === "string" ? record.handle : "";
    const productId = typeof record.productId === "string" ? record.productId : null;
    const name = typeof record.name === "string" ? record.name.trim() : "";
    const image = typeof record.image === "string" ? record.image.trim() : "";
    if (!handle || !name) return NextResponse.json({ error: "Pick a product to save." }, { status: 400 });
    const id = await addWishlistItem({ userId: user.id, productHandle: handle, productId, productName: name, image });
    return NextResponse.json({ ok: true, id });
  } catch (error) {
    return jsonError(error, "Could not save that product.");
  }
}

export async function DELETE(request: Request) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to update saved merchandise.", login: true }, { status: 401 });
  try {
    const body = await readJson(request);
    const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    const queryHandle = new URL(request.url).searchParams.get("handle") || "";
    const handle = typeof record.handle === "string" ? record.handle : queryHandle;
    if (!handle) return NextResponse.json({ error: "Pick a product to remove." }, { status: 400 });
    await removeWishlistItem(user.id, handle);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "Could not update saved merchandise.");
  }
}
