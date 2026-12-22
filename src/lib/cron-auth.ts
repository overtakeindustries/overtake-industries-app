import crypto from "node:crypto";

function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function cronSecret() {
  return process.env.CRON_SECRET?.trim() || "";
}

export function authorizeCron(request: Request) {
  const secret = cronSecret();
  if (!secret) {
    return { ok: false as const, status: 503, error: "CRON_SECRET is not set." };
  }
  const header = request.headers.get("authorization") || "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token || !safeEqual(token, secret)) {
    return { ok: false as const, status: 401, error: "Cron authorization required." };
  }
  return { ok: true as const };
}

export function wantsDryRun(request: Request) {
  const url = new URL(request.url);
  const value = url.searchParams.get("dryRun") || url.searchParams.get("dry_run");
  return value === "1" || value === "true";
}
