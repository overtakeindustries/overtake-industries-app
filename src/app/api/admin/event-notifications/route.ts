import { NextResponse } from "next/server";
import { denyAdminApi, getAdminAccess } from "@/lib/admin";
import { countEventNotificationSubscribers, listEventNotificationSubscribers } from "@/lib/db";
import { jsonError } from "@/lib/http";

async function deny() {
  const blocked = await denyAdminApi("subscribers");
  if (blocked) return blocked;
  const access = await getAdminAccess();
  if (access.status !== "ok") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  return null;
}

export async function GET() {
  const blocked = await deny();
  if (blocked) return blocked;
  try {
    const subscribers = await listEventNotificationSubscribers();
    return NextResponse.json({
      count: await countEventNotificationSubscribers(),
      subscribers,
    });
  } catch (error) {
    return jsonError(error, "Could not load subscribers.");
  }
}
