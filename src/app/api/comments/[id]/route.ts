import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { deleteComment } from "@/lib/lounge";
import { parseId } from "@/lib/validate";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to delete a comment.", login: true }, { status: 401 });
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That comment could not be found." }, { status: 404 });
  try {
    await deleteComment(user.id, id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "Could not delete that comment.");
  }
}
