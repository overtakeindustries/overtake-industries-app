import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { countUnreadMessages } from "@/lib/lounge";

export async function GET() {
  const { user } = await getViewer();
  if (!user) return NextResponse.json({ unread: 0 });
  try {
    return NextResponse.json({ unread: await countUnreadMessages(user.id) });
  } catch (error) {
    return jsonError(error, "Could not load unread messages.");
  }
}
