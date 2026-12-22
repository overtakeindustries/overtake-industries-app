import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin";
import { countEventNotificationSubscribers, listEventNotificationSubscribers } from "@/lib/db";
import { jsonError } from "@/lib/http";

async function deny() {
  const access = await getAdminAccess();
  if (access.status === "anonymous") return NextResponse.json({ error: "Log in with an admin account." }, { status: 401 });
  if (access.status === "forbidden") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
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
