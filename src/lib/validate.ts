import { isContactCategory } from "./contact";
import { pacificLocalToIso } from "./format";
import { detectNsfw, NSFW_BLOCK_ERROR } from "./nsfw-filter";
import { isUsernameReserved, RESERVED_USERNAME_ERROR, USERNAME_FORMAT_ERROR, type UsernameReserveOptions } from "./reserved-usernames";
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
  if (detectNsfw(name).blocked) return { ok: false, error: NSFW_BLOCK_ERROR };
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

const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;

function asRecord(body: unknown) {
  return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
}

function textField(record: Record<string, unknown>, key: string) {
  return typeof record[key] === "string" ? record[key].trim() : "";
}

function optionalHandle(value: string) {
  const cleaned = value.replace(/^@/, "").trim();
  if (!cleaned) return { ok: true as const, value: null };
  if (!/^[A-Za-z0-9._]{1,40}$/.test(cleaned)) return { ok: false as const };
  return { ok: true as const, value: cleaned };
}

function optionalYear(value: unknown) {
  if (value == null || value === "") return { ok: true as const, value: null };
  const year = Number(value);
  if (!Number.isInteger(year) || year < 1900 || year > 2100) return { ok: false as const };
  return { ok: true as const, value: year };
}

function optionalHorsepower(value: unknown) {
  if (value == null || value === "") return { ok: true as const, value: null };
  const hp = Number(value);
  if (!Number.isInteger(hp) || hp < 0 || hp > 5000) return { ok: false as const };
  return { ok: true as const, value: hp };
}

function optionalWebsite(value: string) {
  if (!value) return { ok: true as const, value: null };
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return { ok: false as const };
    if (value.length > 200) return { ok: false as const };
    return { ok: true as const, value };
  } catch {
    return { ok: false as const };
  }
}

export function parseUsername(value: string, options: UsernameReserveOptions = {}) {
  const username = value.trim().toLowerCase();
  if (!username) return { ok: true as const, value: null };
  if (!USERNAME_PATTERN.test(username)) return { ok: false as const, error: USERNAME_FORMAT_ERROR };
  if (isUsernameReserved(username, options)) return { ok: false as const, error: RESERVED_USERNAME_ERROR };
  return { ok: true as const, value: username };
}

export function parseProfile(body: unknown, options: UsernameReserveOptions = {}):
  | {
      ok: true;
      displayName: string;
      username: string | null;
      bio: string;
      instagram: string | null;
      tiktok: string | null;
      youtube: string | null;
      website: string | null;
      profilePublic: boolean;
      avatarDataUrl: string | null;
    }
  | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Add your profile details." };
  const displayName = textField(record, "displayName");
  const username = parseUsername(textField(record, "username"), options);
  const bio = textField(record, "bio");
  const instagram = optionalHandle(textField(record, "instagram"));
  const tiktok = optionalHandle(textField(record, "tiktok"));
  const youtube = optionalHandle(textField(record, "youtube"));
  const website = optionalWebsite(textField(record, "website"));
  // Founder status and affiliation badges are never accepted from profile updates.
  // Extra keys such as isFounder, role, staffRole, or affiliationBadge are ignored.
  const avatarDataUrl = textField(record, "avatarDataUrl") || null;
  if (displayName.length < 2 || displayName.length > 80) return { ok: false, error: "Enter a display name." };
  if (!username.ok) return { ok: false, error: username.error };
  if (bio.length > 600) return { ok: false, error: "Keep the bio under 600 characters." };
  if (!instagram.ok) return { ok: false, error: "Enter a valid Instagram handle, or leave it blank." };
  if (!tiktok.ok) return { ok: false, error: "Enter a valid TikTok handle, or leave it blank." };
  if (!youtube.ok) return { ok: false, error: "Enter a valid YouTube handle, or leave it blank." };
  if (!website.ok) return { ok: false, error: "Enter a full website URL starting with https://, or leave it blank." };
  if (asBool(record.profilePublic) && !username.value) return { ok: false, error: "Choose a username before making your profile public." };
  if (avatarDataUrl && (!/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(avatarDataUrl) || avatarDataUrl.length > 1_400_000)) {
    return { ok: false, error: "Upload a JPEG, PNG, WebP, or GIF profile photo under about 1 MB." };
  }
  return {
    ok: true,
    displayName,
    username: username.value,
    bio,
    instagram: instagram.value,
    tiktok: tiktok.value,
    youtube: youtube.value,
    website: website.value,
    profilePublic: asBool(record.profilePublic),
    avatarDataUrl,
  };
}

export function parseNotificationPreferences(body: unknown): { ok: true; notifyEvents: boolean; notifyProducts: boolean } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Choose your notification preferences." };
  return { ok: true, notifyEvents: asBool(record.notifyEvents), notifyProducts: asBool(record.notifyProducts) };
}

export function parseMessagingPreferences(body: unknown): { ok: true; acceptsDms: boolean } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Choose whether you accept Direct Messages." };
  return { ok: true, acceptsDms: asBool(record.acceptsDms) };
}

function parsePlainText(value: unknown, min: number, max: number, emptyError: string, longError: string) {
  const text = typeof value === "string" ? value.replace(/\r\n/g, "\n").trim() : "";
  if (text.length < min) return { ok: false as const, error: emptyError };
  if (text.length > max) return { ok: false as const, error: longError };
  return { ok: true as const, value: text };
}

export function parseLoungePost(body: unknown): { ok: true; body: string; image: string | null } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Write a Lounge post." };
  const text = parsePlainText(record.body, 1, 2000, "Write a Lounge post.", "Keep Lounge posts under 2,000 characters.");
  if (!text.ok) return text;
  const image = textField(record, "image") || null;
  if (image && (!/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(image) || image.length > 1_400_000)) {
    return { ok: false, error: "Upload a JPEG, PNG, WebP, or GIF photo under about 1 MB." };
  }
  return { ok: true, body: text.value, image };
}

export function parseLoungeReply(body: unknown): { ok: true; body: string } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Write a reply." };
  const text = parsePlainText(record.body, 1, 1000, "Write a reply.", "Keep replies under 1,000 characters.");
  if (!text.ok) return text;
  return { ok: true, body: text.value };
}

export function parseCommunityComment(body: unknown):
  | { ok: true; kind: "garage" | "spotlight"; username: string | null; spotlightId: number | null; body: string }
  | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Write a comment." };
  const kind = textField(record, "kind");
  if (kind !== "garage" && kind !== "spotlight") return { ok: false, error: "Choose a garage or Build Spotlight feature." };
  const username = textField(record, "username").toLowerCase() || null;
  const spotlightId = parseId(record.spotlightId);
  if (kind === "garage" && !username) return { ok: false, error: "That garage could not be found." };
  if (kind === "spotlight" && !spotlightId) return { ok: false, error: "That Build Spotlight feature could not be found." };
  const text = parsePlainText(record.body, 1, 1000, "Write a comment.", "Keep comments under 1,000 characters.");
  if (!text.ok) return text;
  return { ok: true, kind, username, spotlightId, body: text.value };
}

export function parseDirectMessage(body: unknown): { ok: true; threadId: number | null; username: string | null; body: string } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Write a message." };
  const threadId = parseId(record.threadId);
  const username = textField(record, "username").toLowerCase() || null;
  if (!threadId && !username) return { ok: false, error: "Choose a member to message." };
  const text = parsePlainText(record.body, 1, 2000, "Write a message.", "Keep messages under 2,000 characters.");
  if (!text.ok) return text;
  return { ok: true, threadId, username, body: text.value };
}

export function parseBlockMember(body: unknown): { ok: true; username: string } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Enter the username to block." };
  const username = textField(record, "username").toLowerCase();
  if (!/^[a-z0-9_]{3,24}$/.test(username)) return { ok: false, error: "Enter a valid username to block." };
  return { ok: true, username };
}

const REPORT_REASONS = ["spam", "harassment", "hate", "safety", "other"] as const;

export function parseCommunityReport(body: unknown):
  | { ok: true; targetKind: "lounge_post" | "lounge_reply" | "comment" | "dm_thread"; targetId: number; reason: string; details: string | null }
  | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Choose what you are reporting." };
  const targetKind = textField(record, "targetKind");
  const targetId = parseId(record.targetId);
  const reason = textField(record, "reason").toLowerCase();
  const details = textField(record, "details") || null;
  if (targetKind !== "lounge_post" && targetKind !== "lounge_reply" && targetKind !== "comment" && targetKind !== "dm_thread") {
    return { ok: false, error: "Choose a Lounge post, reply, comment, or Direct Message thread." };
  }
  if (!targetId) return { ok: false, error: "That item could not be found." };
  if (!REPORT_REASONS.includes(reason as (typeof REPORT_REASONS)[number])) return { ok: false, error: "Choose a report reason." };
  if (details && details.length > 500) return { ok: false, error: "Keep report details under 500 characters." };
  return { ok: true, targetKind, targetId, reason, details };
}

export function parseModerationAction(body: unknown):
  | {
      ok: true;
      action:
        | "remove_post"
        | "remove_reply"
        | "remove_comment"
        | "dismiss_report"
        | "resolve_report"
        | "dismiss_nsfw"
        | "resolve_nsfw"
        | "mute"
        | "unmute";
      id: number | null;
      userId: number | null;
      query: string | null;
    }
  | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Choose a moderation action." };
  const action = textField(record, "action");
  if (
    action !== "remove_post" &&
    action !== "remove_reply" &&
    action !== "remove_comment" &&
    action !== "dismiss_report" &&
    action !== "resolve_report" &&
    action !== "dismiss_nsfw" &&
    action !== "resolve_nsfw" &&
    action !== "mute" &&
    action !== "unmute"
  ) {
    return { ok: false, error: "Choose a moderation action." };
  }
  return {
    ok: true,
    action,
    id: parseId(record.id),
    userId: parseId(record.userId),
    query: textField(record, "query") || null,
  };
}

export function parseAccountDeletion(body: unknown): { ok: true; password: string; confirm: string } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Confirm account deletion with your password." };
  const password = typeof record.password === "string" ? record.password : "";
  const confirm = textField(record, "confirm").toUpperCase();
  if (!password) return { ok: false, error: "Enter your password to delete the account." };
  if (confirm !== "DELETE") return { ok: false, error: "Type DELETE to confirm." };
  return { ok: true, password, confirm };
}

export function parseGarageVehicle(body: unknown):
  | {
      ok: true;
      year: number | null;
      make: string;
      model: string;
      trim: string | null;
      horsepower: number | null;
      specs: string | null;
      modifications: string | null;
    }
  | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Add the vehicle details." };
  const make = textField(record, "make");
  const model = textField(record, "model");
  const trim = textField(record, "trim") || null;
  const specs = textField(record, "specs") || null;
  const modifications = textField(record, "modifications") || null;
  const year = optionalYear(record.year);
  const horsepower = optionalHorsepower(record.horsepower);
  if (make.length < 1 || make.length > 60) return { ok: false, error: "Enter the vehicle make." };
  if (model.length < 1 || model.length > 60) return { ok: false, error: "Enter the vehicle model." };
  if (trim && trim.length > 60) return { ok: false, error: "Keep the trim under 60 characters." };
  if (!year.ok) return { ok: false, error: "Enter a valid vehicle year, or leave it blank." };
  if (!horsepower.ok) return { ok: false, error: "Enter horsepower as a whole number, or leave it blank." };
  if (specs && specs.length > 1000) return { ok: false, error: "Keep the specifications under 1,000 characters." };
  if (modifications && modifications.length > 2000) return { ok: false, error: "Keep the modifications under 2,000 characters." };
  return { ok: true, year: year.value, make, model, trim, horsepower: horsepower.value, specs, modifications };
}

export function parseGaragePhoto(body: unknown): { ok: true; image: string } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Upload a vehicle photo." };
  const image = textField(record, "image");
  if (!/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(image) || image.length > 1_400_000) {
    return { ok: false, error: "Upload a JPEG, PNG, WebP, or GIF photo under about 1 MB." };
  }
  return { ok: true, image };
}

export function parseGarageLog(body: unknown): { ok: true; title: string; body: string; loggedAt: string } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Add a build progress entry." };
  const title = textField(record, "title");
  const bodyText = textField(record, "body");
  const loggedAt = textField(record, "loggedAt") || new Date().toISOString().slice(0, 10);
  if (title.length < 2 || title.length > 80) return { ok: false, error: "Enter a short milestone title." };
  if (bodyText.length < 2 || bodyText.length > 2000) return { ok: false, error: "Describe the build progress." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(loggedAt)) return { ok: false, error: "Enter the milestone date." };
  return { ok: true, title, body: bodyText, loggedAt };
}

export function parseBuildSubmission(body: unknown):
  | {
      ok: true;
      ownerName: string;
      instagram: string | null;
      year: number | null;
      make: string;
      model: string;
      horsepower: number | null;
      engineMods: string;
      suspension: string;
      wheelsTires: string;
      buildStory: string;
      futurePlans: string;
      photos: string[];
      publishingPermission: boolean;
    }
  | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Fill out the Submit Your Build form." };
  const ownerName = textField(record, "ownerName");
  const instagram = optionalHandle(textField(record, "instagram"));
  const year = optionalYear(record.year);
  const make = textField(record, "make");
  const model = textField(record, "model");
  const horsepower = optionalHorsepower(record.horsepower);
  const engineMods = textField(record, "engineMods");
  const suspension = textField(record, "suspension");
  const wheelsTires = textField(record, "wheelsTires");
  const buildStory = textField(record, "buildStory");
  const futurePlans = textField(record, "futurePlans");
  const photos = Array.isArray(record.photos) ? record.photos.filter((item): item is string => typeof item === "string") : [];
  if (ownerName.length < 2 || ownerName.length > 80) return { ok: false, error: "Enter the owner name or username." };
  if (!instagram.ok) return { ok: false, error: "Enter a valid Instagram handle, or leave it blank." };
  if (!year.ok || year.value == null) return { ok: false, error: "Enter the vehicle year." };
  if (make.length < 1 || make.length > 60) return { ok: false, error: "Enter the vehicle make." };
  if (model.length < 1 || model.length > 60) return { ok: false, error: "Enter the vehicle model." };
  if (!horsepower.ok) return { ok: false, error: "Enter horsepower as a whole number, or leave it blank." };
  if (engineMods.length < 2 || engineMods.length > 2000) return { ok: false, error: "Describe the engine modifications." };
  if (suspension.length < 2 || suspension.length > 2000) return { ok: false, error: "Describe the suspension setup." };
  if (wheelsTires.length < 2 || wheelsTires.length > 2000) return { ok: false, error: "Enter the wheel and tire specifications." };
  if (buildStory.length < 10 || buildStory.length > 4000) return { ok: false, error: "Tell the personal build story." };
  if (futurePlans.length < 2 || futurePlans.length > 2000) return { ok: false, error: "Share the future modification plans." };
  if (photos.length < 1 || photos.length > 5) return { ok: false, error: "Upload 1 to 5 vehicle photographs." };
  if (photos.some((photo) => !/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(photo) || photo.length > 1_400_000)) {
    return { ok: false, error: "Each photo must be a JPEG, PNG, WebP, or GIF under about 1 MB." };
  }
  if (!asBool(record.publishingPermission)) return { ok: false, error: "Publishing permission is required before submitting." };
  return {
    ok: true,
    ownerName,
    instagram: instagram.value,
    year: year.value,
    make,
    model,
    horsepower: horsepower.value,
    engineMods,
    suspension,
    wheelsTires,
    buildStory,
    futurePlans,
    photos,
    publishingPermission: true,
  };
}

export function parseSpotlightModeration(body: unknown):
  | { ok: true; action: "approve" | "decline" | "unpublish" | "delete"; featuredDate: string | null; adminNote: string | null }
  | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Choose a moderation action." };
  const action = textField(record, "action");
  if (action !== "approve" && action !== "decline" && action !== "unpublish" && action !== "delete") {
    return { ok: false, error: "Choose Approve, Decline, Unpublish, or Delete." };
  }
  const featuredDate = textField(record, "featuredDate") || null;
  const adminNote = textField(record, "adminNote") || null;
  if (featuredDate && !/^\d{4}-\d{2}-\d{2}$/.test(featuredDate)) return { ok: false, error: "Enter the featured date as YYYY-MM-DD." };
  if (adminNote && adminNote.length > 500) return { ok: false, error: "Keep the note under 500 characters." };
  return { ok: true, action, featuredDate, adminNote };
}

export function parseMediaItem(body: unknown):
  | { ok: true; kind: "photo" | "video"; title: string; caption: string | null; image: string | null; videoUrl: string | null; published: boolean }
  | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Add the media details." };
  const kind = textField(record, "kind") === "video" ? "video" : "photo";
  const title = textField(record, "title");
  const caption = textField(record, "caption") || null;
  const image = textField(record, "image") || null;
  const videoUrl = textField(record, "videoUrl") || null;
  if (title.length < 2 || title.length > 120) return { ok: false, error: "Enter a media title." };
  if (caption && caption.length > 240) return { ok: false, error: "Keep the caption under 240 characters." };
  if (kind === "photo") {
    if (!image || !/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(image) || image.length > 1_400_000) {
      return { ok: false, error: "Upload a JPEG, PNG, WebP, or GIF photo under about 1 MB." };
    }
  } else if (!videoUrl || !/^https:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com)\//i.test(videoUrl) || videoUrl.length > 300) {
    return { ok: false, error: "Add a YouTube or Vimeo URL." };
  }
  return { ok: true, kind, title, caption, image, videoUrl, published: asBool(record.published) };
}

export function parseStaffRole(body: unknown): { ok: true; email: string; role: "admin" | "editor" } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Enter the staff email and role." };
  const email = textField(record, "email").toLowerCase();
  const role = textField(record, "role");
  if (!emailPattern.test(email)) return { ok: false, error: "Enter a valid staff email." };
  if (role !== "admin" && role !== "editor") return { ok: false, error: "Choose the admin or editor role." };
  return { ok: true, email, role };
}

export function parseAnalyticsSettings(body: unknown):
  | { ok: true; gaMeasurementId: string; gaEnabled: boolean; metaPixelId: string; metaEnabled: boolean }
  | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Add the analytics settings." };
  const gaMeasurementId = textField(record, "gaMeasurementId").toUpperCase();
  const metaPixelId = textField(record, "metaPixelId");
  if (gaMeasurementId && !/^G-[A-Z0-9]+$/.test(gaMeasurementId) && !/^UA-\d+-\d+$/.test(gaMeasurementId)) {
    return { ok: false, error: "Enter a Google Analytics Measurement ID like G-XXXXXXXX, or leave it blank." };
  }
  if (metaPixelId && !/^\d{5,20}$/.test(metaPixelId)) return { ok: false, error: "Enter a numeric Meta Pixel ID, or leave it blank." };
  return {
    ok: true,
    gaMeasurementId,
    gaEnabled: asBool(record.gaEnabled) && Boolean(gaMeasurementId),
    metaPixelId,
    metaEnabled: asBool(record.metaEnabled) && Boolean(metaPixelId),
  };
}

export function parseFeatureFlag(body: unknown): { ok: true; key: string; enabled: boolean } | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Choose a feature flag." };
  const key = textField(record, "key");
  if (!/^[a-z0-9_]{3,60}$/.test(key)) return { ok: false, error: "That feature flag could not be found." };
  return { ok: true, key, enabled: asBool(record.enabled) };
}

const SPONSORSHIP_TIERS = ["ambassador", "product", "event"] as const;
const SPONSORSHIP_STATUSES = ["pending", "reviewing", "approved", "declined"] as const;

function parseSocialHandle(value: string) {
  const cleaned = value.replace(/^@/, "").trim();
  if (!cleaned) return { ok: true as const, value: null };
  if (!/^[A-Za-z0-9._-]{1,40}$/.test(cleaned)) return { ok: false as const };
  return { ok: true as const, value: cleaned };
}

export function isSponsorshipTier(value: string): value is (typeof SPONSORSHIP_TIERS)[number] {
  return SPONSORSHIP_TIERS.includes(value as (typeof SPONSORSHIP_TIERS)[number]);
}

export function isSponsorshipStatus(value: string): value is (typeof SPONSORSHIP_STATUSES)[number] {
  return SPONSORSHIP_STATUSES.includes(value as (typeof SPONSORSHIP_STATUSES)[number]);
}

export function parseSponsorshipApplication(body: unknown):
  | {
      ok: true;
      name: string;
      email: string;
      phone: string | null;
      tier: (typeof SPONSORSHIP_TIERS)[number];
      instagram: string | null;
      tiktok: string | null;
      youtube: string | null;
      location: string;
      details: string;
      pitch: string;
      conductAgreed: true;
      honeypot: string;
    }
  | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Fill out the sponsorship application." };
  const name = textField(record, "name");
  const email = textField(record, "email").toLowerCase();
  const phone = textField(record, "phone");
  const tier = textField(record, "tier");
  const instagram = parseSocialHandle(textField(record, "instagram"));
  const tiktok = parseSocialHandle(textField(record, "tiktok"));
  const youtube = parseSocialHandle(textField(record, "youtube"));
  const location = textField(record, "location");
  const details = textField(record, "details");
  const pitch = textField(record, "pitch");
  const honeypot = textField(record, "company");
  if (name.length < 2 || name.length > 80) return { ok: false, error: "Enter your full name." };
  if (detectNsfw(name).blocked) return { ok: false, error: NSFW_BLOCK_ERROR };
  if (!emailPattern.test(email) || email.length > 120) return { ok: false, error: "Enter a valid email." };
  if (phone) {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) return { ok: false, error: "Enter a phone number, or leave it blank." };
  }
  if (!isSponsorshipTier(tier)) return { ok: false, error: "Choose the tier you are applying for." };
  if (!instagram.ok) return { ok: false, error: "Enter a valid Instagram handle, or leave it blank." };
  if (!tiktok.ok) return { ok: false, error: "Enter a valid TikTok handle, or leave it blank." };
  if (!youtube.ok) return { ok: false, error: "Enter a valid YouTube handle, or leave it blank." };
  if (!instagram.value && !tiktok.value && !youtube.value) {
    return { ok: false, error: "Enter at least one Instagram, TikTok, or YouTube handle." };
  }
  if (location.length < 2 || location.length > 120) return { ok: false, error: "Enter your city or location." };
  if (details.length < 10 || details.length > 2000) return { ok: false, error: "Describe the vehicle build or business." };
  if (pitch.length < 20 || pitch.length > 4000) return { ok: false, error: "Tell us why you want to rep OTI and what you can deliver." };
  if (detectNsfw(`${location}\n${details}\n${pitch}`).blocked) return { ok: false, error: NSFW_BLOCK_ERROR };
  if (!asBool(record.conductAgreed)) {
    return { ok: false, error: "Confirm the OTI code of conduct before submitting." };
  }
  return {
    ok: true,
    name,
    email,
    phone: phone || null,
    tier,
    instagram: instagram.value,
    tiktok: tiktok.value,
    youtube: youtube.value,
    location,
    details,
    pitch,
    conductAgreed: true,
    honeypot,
  };
}

export function parseSponsorshipReview(body: unknown):
  | {
      ok: true;
      status: (typeof SPONSORSHIP_STATUSES)[number] | null;
      adminNotes: string | null | undefined;
      affiliationBadge: unknown;
      grantAffiliationBadge: boolean;
    }
  | { ok: false; error: string } {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Update the application status or notes." };
  const statusText = textField(record, "status");
  const hasNotes = Object.prototype.hasOwnProperty.call(record, "adminNotes");
  const adminNotes = hasNotes ? textField(record, "adminNotes") || null : undefined;
  const grantAffiliationBadge = record.grantAffiliationBadge === true || Object.prototype.hasOwnProperty.call(record, "affiliationBadge");
  if (statusText && !isSponsorshipStatus(statusText)) {
    return { ok: false, error: "Choose pending, reviewing, approved, or declined." };
  }
  if (!statusText && adminNotes === undefined && !grantAffiliationBadge) {
    return { ok: false, error: "Update the application status or notes." };
  }
  if (adminNotes && adminNotes.length > 2000) return { ok: false, error: "Keep internal notes under 2,000 characters." };
  return {
    ok: true,
    status: statusText ? (statusText as (typeof SPONSORSHIP_STATUSES)[number]) : null,
    adminNotes,
    affiliationBadge: record.affiliationBadge,
    grantAffiliationBadge,
  };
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
