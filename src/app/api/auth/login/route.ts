import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { authenticate, createSession } from "@/lib/auth";
import { getStaffRole } from "@/lib/staff";
import { SESSION_COOKIE, requestProtocol, sessionCookieOptions } from "@/lib/cookies";
import { mergeGuestCart } from "@/lib/db";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { createTwoFactorChallenge, getAdminTotp } from "@/lib/records";
import { parseLogin } from "@/lib/validate";

export async function POST(request: Request) {
  const parsed = parseLogin(await readJson(request));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  try {
    const user = await authenticate(parsed.email, parsed.password);
    if (!user) return NextResponse.json({ error: "Email or password doesn't match." }, { status: 401 });
    if (await getStaffRole(user)) {
      const totp = await getAdminTotp(user.id);
      if (totp && Number(totp.enabled) === 1) {
        const challenge = await createTwoFactorChallenge(user.id);
        return NextResponse.json({ ok: true, twoFactorRequired: true, challenge });
      }
    }
    const viewer = await getViewer();
    await mergeGuestCart(user.id, viewer.guestToken);
    const token = await createSession(user.id);
    const jar = await cookies();
    jar.set(SESSION_COOKIE, token, sessionCookieOptions(requestProtocol(request)));
    return NextResponse.json({ ok: true, name: user.name, email: user.email });
  } catch (error) {
    return jsonError(error, "Could not log in.");
  }
}
