import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { deleteSession } from "@/lib/auth";
import { SESSION_COOKIE, requestProtocol, sessionCookieOptions } from "@/lib/cookies";

export async function POST(request: Request) {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);
  jar.set(SESSION_COOKIE, "", { ...sessionCookieOptions(requestProtocol(request)), maxAge: 0 });
  return NextResponse.json({ ok: true });
}
