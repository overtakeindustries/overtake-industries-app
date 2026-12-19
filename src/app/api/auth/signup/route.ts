import { NextResponse } from "next/server";
import { registerUser, createSession } from "@/lib/auth";
import { SESSION_COOKIE, requestProtocol, sessionCookieOptions } from "@/lib/cookies";
import { mergeGuestCart } from "@/lib/db";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { parseSignup } from "@/lib/validate";
import { cookies } from "next/headers";

export async function POST(request: Request) {
  const parsed = parseSignup(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const user = await registerUser(parsed.name, parsed.email, parsed.password);
    const viewer = await getViewer();
    await mergeGuestCart(user.id, viewer.guestToken);
    const token = await createSession(user.id);
    const jar = await cookies();
    jar.set(SESSION_COOKIE, token, sessionCookieOptions(requestProtocol(request)));
    return NextResponse.json({ ok: true, name: user.name, email: user.email });
  } catch (error) {
    return jsonError(error, "Could not create the account.");
  }
}
