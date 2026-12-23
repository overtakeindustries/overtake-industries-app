import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { getThread } from "@/lib/lounge";
import { parseId } from "@/lib/validate";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ error: "Log in to open Direct Messages.", login: true }, { status: 401 });
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "That conversation could not be found." }, { status: 404 });
  try {
    return NextResponse.json(await getThread(user.id, id));
  } catch (error) {
    return jsonError(error, "Could not load that conversation.");
  }
}
