import type { ContactInput } from "./types";

export function safeNext(next: string | null | undefined, fallback = "/account") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseSignup(body: unknown): { ok: true; name: string; email: string; password: string } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Enter your name, email, and a password." };
  const record = body as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  const password = typeof record.password === "string" ? record.password : "";
  if (name.length < 2 || name.length > 80) return { ok: false, error: "Enter the name you want on the account." };
  if (!emailPattern.test(email) || email.length > 120) return { ok: false, error: "Enter a valid email." };
  if (password.length < 8) return { ok: false, error: "Use at least 8 characters for the password." };
  if (password.length > 72) return { ok: false, error: "Use a password of 72 characters or fewer." };
  return { ok: true, name, email, password };
}

export function parseLogin(body: unknown): { ok: true; email: string; password: string } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Enter your email and password." };
  const record = body as Record<string, unknown>;
  const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  const password = typeof record.password === "string" ? record.password : "";
  if (!email || !password) return { ok: false, error: "Enter your email and password." };
  return { ok: true, email, password };
}

export function parseQty(value: unknown) {
  const qty = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(qty) || qty < 1 || qty > 10) return null;
  return qty;
}

export function parseId(value: unknown) {
  const id = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(id) || id < 1) return null;
  return id;
}

export function parseCheckout(body: unknown): { ok: true; contact: ContactInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Add a name and shipping address." };
  const record = body as Record<string, unknown>;
  const text = (key: string) => (typeof record[key] === "string" ? record[key].trim() : "");
  const contact: ContactInput = {
    name: text("name"),
    email: text("email").toLowerCase(),
    phone: text("phone"),
    line1: text("line1"),
    city: text("city"),
    state: text("state").toUpperCase(),
    zip: text("zip"),
  };
  if (contact.name.length < 2) return { ok: false, error: "Enter the name for this order." };
  if (!emailPattern.test(contact.email)) return { ok: false, error: "Enter an email for the receipt." };
  if (contact.phone) {
    const digits = contact.phone.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) return { ok: false, error: "Enter a phone number, or leave it blank." };
  }
  if (contact.line1.length < 4) return { ok: false, error: "Enter a street address." };
  if (contact.city.length < 2) return { ok: false, error: "Enter a city." };
  if (!/^[A-Z]{2}$/.test(contact.state)) return { ok: false, error: "Use the 2-letter state, like CA." };
  if (!/^\d{5}(-\d{4})?$/.test(contact.zip)) return { ok: false, error: "Enter a 5-digit ZIP code." };
  return { ok: true, contact };
}

export function parseRsvp(body: unknown): { ok: true; eventId: number; status: "going" | "interested" | "none" } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Choose Going or Interested." };
  const record = body as Record<string, unknown>;
  const eventId = parseId(record.eventId);
  const status = record.status;
  if (!eventId) return { ok: false, error: "That event could not be found." };
  if (status !== "going" && status !== "interested" && status !== "none") {
    return { ok: false, error: "Choose Going or Interested." };
  }
  return { ok: true, eventId, status };
}
