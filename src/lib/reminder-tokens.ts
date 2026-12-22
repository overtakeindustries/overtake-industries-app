import crypto from "node:crypto";

export type ReminderAction = "going" | "unsubscribe";

export type ReminderTokenPayload = {
  action: ReminderAction;
  userId: number;
  eventId?: number;
  expiresAt: number;
};

const DEV_FALLBACK_SECRET = "oti-dev-reminder-links";

function signingSecret() {
  return process.env.CRON_SECRET?.trim() || process.env.REMINDER_LINK_SECRET?.trim() || DEV_FALLBACK_SECRET;
}

function encode(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function decode(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function sign(body: string) {
  return crypto.createHmac("sha256", signingSecret()).update(body).digest("base64url");
}

function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signReminderToken(payload: ReminderTokenPayload) {
  const body = encode(
    JSON.stringify({
      a: payload.action,
      u: payload.userId,
      e: payload.eventId ?? null,
      x: payload.expiresAt,
    }),
  );
  return `${body}.${sign(body)}`;
}

export function readReminderToken(token: string | null | undefined): ReminderTokenPayload | null {
  if (!token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  if (!safeEqual(signature, sign(body))) return null;
  try {
    const parsed = JSON.parse(decode(body)) as { a?: unknown; u?: unknown; e?: unknown; x?: unknown };
    const action = parsed.a === "going" || parsed.a === "unsubscribe" ? parsed.a : null;
    const userId = typeof parsed.u === "number" ? parsed.u : Number(parsed.u);
    const eventId = parsed.e == null ? undefined : typeof parsed.e === "number" ? parsed.e : Number(parsed.e);
    const expiresAt = typeof parsed.x === "number" ? parsed.x : Number(parsed.x);
    if (!action || !Number.isInteger(userId) || userId < 1 || !Number.isFinite(expiresAt)) return null;
    if (action === "going" && (!Number.isInteger(eventId) || (eventId ?? 0) < 1)) return null;
    if (expiresAt < Date.now()) return null;
    return { action, userId, eventId, expiresAt };
  } catch {
    return null;
  }
}

export function goingTokenExpiry(startsAt: string) {
  const start = new Date(startsAt).getTime();
  const fallback = Date.now() + 14 * 86400000;
  if (Number.isNaN(start)) return fallback;
  return Math.max(start + 6 * 3600000, Date.now() + 86400000);
}

export function unsubscribeTokenExpiry() {
  return Date.now() + 180 * 86400000;
}
