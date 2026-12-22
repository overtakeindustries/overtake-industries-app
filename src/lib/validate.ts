import { pacificLocalToIso } from "./format";
import type { ContactInput, EventInput } from "./types";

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

function asBool(value: unknown) {
  return value === true || value === 1 || value === "1" || value === "true" || value === "on";
}

function flyerOk(flyer: string) {
  if (!flyer) return true;
  if (flyer.startsWith("/") && !flyer.startsWith("//") && !flyer.includes("..") && flyer.length <= 300) return true;
  if (/^https?:\/\//i.test(flyer) && flyer.length <= 500) return true;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(flyer) && flyer.length <= 1_400_000) return true;
  return false;
}

export function parseEvent(body: unknown): { ok: true; event: EventInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Add the event details." };
  const record = body as Record<string, unknown>;
  const text = (key: string) => (typeof record[key] === "string" ? record[key].trim() : "");
  const title = text("title");
  const description = text("description");
  const locationName = text("locationName");
  const locationDetail = text("locationDetail");
  const date = text("date");
  const time = text("time").slice(0, 5);
  const endDate = text("endDate");
  const endTime = text("endTime").slice(0, 5);
  const flyer = text("flyer");
  let summary = text("summary");
  if (title.length < 3 || title.length > 120) return { ok: false, error: "Enter an event title." };
  if (description.length < 10 || description.length > 4000) return { ok: false, error: "Add a short description of the event." };
  if (locationName.length < 2 || locationName.length > 120) return { ok: false, error: "Enter the venue or location name." };
  if (locationDetail.length < 2 || locationDetail.length > 200) return { ok: false, error: "Enter the city or address." };
  const startsAt = pacificLocalToIso(date, time);
  if (!startsAt) return { ok: false, error: "Enter the event date and start time." };
  let endsAt: string | null = null;
  if (endDate || endTime) {
    endsAt = pacificLocalToIso(endDate || date, endTime || time);
    if (!endsAt) return { ok: false, error: "Enter a valid end date and time, or leave them blank." };
    if (endsAt <= startsAt) return { ok: false, error: "The end time needs to be after the start time." };
  }
  if (!flyerOk(flyer)) return { ok: false, error: "Use a flyer image URL, a site path, or a photo under about 1 MB." };
  if (!summary) summary = description.split(/(?<=\.)\s/)[0]?.slice(0, 180) || description.slice(0, 180);
  if (summary.length > 220) summary = summary.slice(0, 220);
  return {
    ok: true,
    event: {
      title,
      summary,
      description,
      startsAt,
      endsAt,
      locationName,
      locationDetail,
      flyer,
      isSample: asBool(record.isSample),
      featured: asBool(record.featured),
    },
  };
}

export function parseNotificationEmail(body: unknown): { ok: true; email: string } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Enter a valid email." };
  const record = body as Record<string, unknown>;
  const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  if (!emailPattern.test(email) || email.length > 120) return { ok: false, error: "Enter a valid email." };
  return { ok: true, email };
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
