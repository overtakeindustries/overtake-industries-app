import { isContactCategory } from "./contact";
import { pacificLocalToIso } from "./format";
import type { AdmissionType, ContactInput, EventInput } from "./types";
import type { SiteContent } from "./site-copy";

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

function parsePriceCents(record: Record<string, unknown>, centsKey: string, dollarsKey: string) {
  if (record[centsKey] != null && record[centsKey] !== "") {
    const cents = Number(record[centsKey]);
    if (!Number.isInteger(cents) || cents < 0 || cents > 1_000_000) return { ok: false as const };
    return { ok: true as const, value: cents };
  }
  const dollars = typeof record[dollarsKey] === "string" ? record[dollarsKey].trim() : record[dollarsKey];
  if (dollars == null || dollars === "") return { ok: true as const, value: null };
  const amount = Number(dollars);
  if (!Number.isFinite(amount) || amount < 0 || amount > 10000) return { ok: false as const };
  return { ok: true as const, value: Math.round(amount * 100) };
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
  let capacity: number | null = null;
  if (record.capacity != null && record.capacity !== "") {
    const parsed = Number(record.capacity);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100000) return { ok: false, error: "Capacity must be a whole number of spots, or left blank." };
    capacity = parsed;
  }
  const admissionType: AdmissionType = record.admissionType === "paid" ? "paid" : "free";
  const ga = parsePriceCents(record, "gaPriceCents", "gaPrice");
  const vip = parsePriceCents(record, "vipPriceCents", "vipPrice");
  if (!ga.ok || !vip.ok) return { ok: false, error: "Enter ticket prices in dollars, or leave them blank." };
  const gaLabel = text("gaLabel") || null;
  const vipLabel = text("vipLabel") || null;
  if (gaLabel && gaLabel.length > 80) return { ok: false, error: "Keep the General Admission label under 80 characters." };
  if (vipLabel && vipLabel.length > 80) return { ok: false, error: "Keep the VIP label under 80 characters." };
  const rules = text("rules") || null;
  if (rules && rules.length > 4000) return { ok: false, error: "Keep event rules under 4,000 characters." };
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
      published: record.published == null ? true : asBool(record.published),
      capacity,
      admissionType,
      gaPriceCents: ga.value,
      vipPriceCents: vip.value,
      gaLabel,
      vipLabel,
      vendorRegistrationOpen: asBool(record.vendorRegistrationOpen),
      rules,
    },
  };
}

export function parseContactForm(body: unknown):
  | { ok: true; name: string; email: string; category: string; message: string; honeypot: string }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Fill out the contact form." };
  const record = body as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  const category = typeof record.category === "string" ? record.category.trim() : "";
  const message = typeof record.message === "string" ? record.message.trim() : "";
  const honeypot = typeof record.company === "string" ? record.company.trim() : "";
  if (name.length < 2 || name.length > 80) return { ok: false, error: "Enter your name." };
  if (!emailPattern.test(email) || email.length > 120) return { ok: false, error: "Enter a valid email." };
  if (!isContactCategory(category)) return { ok: false, error: "Choose an inquiry category." };
  if (message.length < 10 || message.length > 4000) return { ok: false, error: "Write a message of at least 10 characters." };
  return { ok: true, name, email, category, message, honeypot };
}

export function parseWaitlist(body: unknown): { ok: true; eventId: number; name: string; email: string } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Add your name and email to join the waitlist." };
  const record = body as Record<string, unknown>;
  const eventId = parseId(record.eventId);
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  if (!eventId) return { ok: false, error: "That event could not be found." };
  if (name.length < 2 || name.length > 80) return { ok: false, error: "Enter the name for the waitlist." };
  if (!emailPattern.test(email) || email.length > 120) return { ok: false, error: "Enter a valid email." };
  return { ok: true, eventId, name, email };
}

export function parseVendorApplication(body: unknown):
  | { ok: true; eventId: number; name: string; email: string; businessName: string; phone: string | null; details: string; honeypot: string }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Fill out the vendor application." };
  const record = body as Record<string, unknown>;
  const eventId = parseId(record.eventId);
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
  const businessName = typeof record.businessName === "string" ? record.businessName.trim() : "";
  const phone = typeof record.phone === "string" ? record.phone.trim() : "";
  const details = typeof record.details === "string" ? record.details.trim() : "";
  const honeypot = typeof record.companyWebsite === "string" ? record.companyWebsite.trim() : "";
  if (!eventId) return { ok: false, error: "That event could not be found." };
  if (name.length < 2 || name.length > 80) return { ok: false, error: "Enter your name." };
  if (!emailPattern.test(email)) return { ok: false, error: "Enter a valid email." };
  if (businessName.length < 2 || businessName.length > 120) return { ok: false, error: "Enter the business or booth name." };
  if (phone) {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) return { ok: false, error: "Enter a phone number, or leave it blank." };
  }
  if (details.length < 10 || details.length > 2000) return { ok: false, error: "Describe what you plan to vend." };
  return { ok: true, eventId, name, email, businessName, phone: phone || null, details, honeypot };
}

export function parseGalleryImage(body: unknown): { ok: true; image: string; caption: string | null } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Upload a gallery photo." };
  const record = body as Record<string, unknown>;
  const image = typeof record.image === "string" ? record.image.trim() : "";
  const caption = typeof record.caption === "string" ? record.caption.trim() : "";
  if (!/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(image) || image.length > 1_400_000) {
    return { ok: false, error: "Upload a JPEG, PNG, WebP, or GIF photo under about 1 MB." };
  }
  if (caption.length > 180) return { ok: false, error: "Keep the caption under 180 characters." };
  return { ok: true, image, caption: caption || null };
}

export function parseSiteContent(body: unknown): { ok: true; content: SiteContent } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Add the homepage copy." };
  const record = body as Record<string, unknown>;
  const text = (key: string) => (typeof record[key] === "string" ? record[key].trim() : "");
  const content: SiteContent = {
    heroHeadline: text("heroHeadline"),
    heroDescription: text("heroDescription"),
    announcementBar: text("announcementBar"),
    aboutHeadline: text("aboutHeadline"),
    aboutCopy: text("aboutCopy"),
  };
  if (content.heroHeadline.length < 3 || content.heroHeadline.length > 80) return { ok: false, error: "Enter a homepage headline." };
  if (content.heroDescription.length < 10 || content.heroDescription.length > 400) return { ok: false, error: "Enter a short homepage description." };
  if (content.announcementBar.length < 3 || content.announcementBar.length > 120) return { ok: false, error: "Enter the announcement bar text." };
  if (content.aboutHeadline.length < 3 || content.aboutHeadline.length > 80) return { ok: false, error: "Enter the About headline." };
  if (content.aboutCopy.length < 20 || content.aboutCopy.length > 4000) return { ok: false, error: "Enter the About copy." };
  return { ok: true, content };
}

export function parseCheckinToken(value: unknown) {
  const token = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!/^OTI-[A-F0-9]{16}$/.test(token)) return null;
  return token;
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
