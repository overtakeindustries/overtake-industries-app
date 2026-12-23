import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin";
import { canViewStoredImage, getStoredImage } from "@/lib/image-store";
import { getViewer } from "@/lib/identity";
import { parseId } from "@/lib/validate";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That photo could not be found." }, { status: 404 });
  const image = await getStoredImage(id);
  if (!image) return NextResponse.json({ error: "That photo could not be found." }, { status: 404 });
  const [{ user }, access] = await Promise.all([getViewer(), getAdminAccess()]);
  const allowed = await canViewStoredImage(image, { userId: user?.id ?? null, staff: access.status === "ok" });
  if (!allowed) return NextResponse.json({ error: "That photo could not be found." }, { status: 404 });
  const bytes = Buffer.from(image.data, "base64");
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": image.mime,
      "Cache-Control": "private, max-age: 3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
