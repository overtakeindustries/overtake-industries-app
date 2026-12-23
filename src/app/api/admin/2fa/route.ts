import { NextResponse } from "next/server";
import { denyAdminApi, getAdminAccess } from "@/lib/admin";
import { jsonError, readJson } from "@/lib/http";
import { qrSvg } from "@/lib/qr";
import { disableAdminTotp, enableAdminTotp, getAdminTotp, saveAdminTotp } from "@/lib/records";
import { generateRecoveryCodes, generateTotpSecret, hashRecoveryCode, otpauthUrl, verifyTotp } from "@/lib/totp";

export async function GET() {
  const blocked = await denyAdminApi("security");
  if (blocked) return blocked;
  const access = await getAdminAccess();
  if (access.status !== "ok") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const totp = await getAdminTotp(access.user.id);
  return NextResponse.json({ enabled: Boolean(totp && Number(totp.enabled) === 1) });
}

export async function POST(request: Request) {
  const blocked = await denyAdminApi("security");
  if (blocked) return blocked;
  const access = await getAdminAccess();
  if (access.status !== "ok") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const body = (await readJson(request)) as { action?: unknown; code?: unknown } | null;
  const action = typeof body?.action === "string" ? body.action : "";
  try {
    if (action === "setup") {
      const secret = generateTotpSecret();
      const recoveryCodes = generateRecoveryCodes();
      await saveAdminTotp(
        access.user.id,
        secret,
        recoveryCodes.map((code) => hashRecoveryCode(code)),
      );
      const url = otpauthUrl(access.user.email, secret);
      return NextResponse.json({ secret, otpauthUrl: url, qrSvg: await qrSvg(url), recoveryCodes });
    }
    if (action === "enable") {
      const code = typeof body?.code === "string" ? body.code : "";
      const totp = await getAdminTotp(access.user.id);
      if (!totp) return NextResponse.json({ error: "Start 2FA setup first." }, { status: 400 });
      if (!verifyTotp(totp.secret, code)) return NextResponse.json({ error: "That authenticator code doesn't match." }, { status: 400 });
      await enableAdminTotp(access.user.id);
      return NextResponse.json({ ok: true, enabled: true });
    }
    if (action === "disable") {
      const code = typeof body?.code === "string" ? body.code : "";
      const totp = await getAdminTotp(access.user.id);
      if (!totp || Number(totp.enabled) !== 1) return NextResponse.json({ error: "Two-factor authentication is not enabled." }, { status: 400 });
      if (!verifyTotp(totp.secret, code)) return NextResponse.json({ error: "That authenticator code doesn't match." }, { status: 400 });
      await disableAdminTotp(access.user.id);
      return NextResponse.json({ ok: true, enabled: false });
    }
    return NextResponse.json({ error: "Choose setup, enable, or disable." }, { status: 400 });
  } catch (error) {
    return jsonError(error, "Could not update two-factor authentication.");
  }
}
