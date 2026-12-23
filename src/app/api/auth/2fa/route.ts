import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { SESSION_COOKIE, requestProtocol, sessionCookieOptions } from "@/lib/cookies";
import { mergeGuestCart } from "@/lib/db";
import { jsonError, readJson } from "@/lib/http";
import { getViewer } from "@/lib/identity";
import { consumeTwoFactorChallenge, getAdminTotp, getUserById, saveRecoveryHashes } from "@/lib/records";
import { hashRecoveryCode, normalizeRecovery, verifyTotp } from "@/lib/totp";

export async function POST(request: Request) {
  const body = (await readJson(request)) as { challenge?: unknown; code?: unknown } | null;
  const challenge = typeof body?.challenge === "string" ? body.challenge.trim() : "";
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  if (!challenge || !code) return NextResponse.json({ error: "Enter the 6-digit authenticator code or a recovery code." }, { status: 400 });
  try {
    const userId = await consumeTwoFactorChallenge(challenge);
    if (!userId) return NextResponse.json({ error: "That login check expired. Log in again." }, { status: 401 });
    const totp = await getAdminTotp(userId);
    if (!totp || Number(totp.enabled) !== 1) return NextResponse.json({ error: "Two-factor authentication is not enabled." }, { status: 400 });
    let ok = verifyTotp(totp.secret, code);
    if (!ok) {
      const hashes = JSON.parse(totp.recovery_hashes) as string[];
      const hashed = hashRecoveryCode(normalizeRecovery(code));
      if (hashes.includes(hashed)) {
        ok = true;
        await saveRecoveryHashes(
          userId,
          hashes.filter((entry) => entry !== hashed),
        );
      }
    }
    if (!ok) return NextResponse.json({ error: "That code doesn't match." }, { status: 401 });
    const user = await getUserById(userId);
    if (!user) return NextResponse.json({ error: "That account could not be found." }, { status: 404 });
    const viewer = await getViewer();
    await mergeGuestCart(user.id, viewer.guestToken);
    const token = await createSession(user.id);
    const jar = await cookies();
    jar.set(SESSION_COOKIE, token, sessionCookieOptions(requestProtocol(request)));
    return NextResponse.json({ ok: true, name: user.name, email: user.email });
  } catch (error) {
    return jsonError(error, "Could not finish login.");
  }
}
