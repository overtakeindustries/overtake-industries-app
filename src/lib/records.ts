import "server-only";

import crypto from "node:crypto";
import { asNumber } from "./sql";
import { StoreError, getDb } from "./db";
import { DEFAULT_SITE_CONTENT, SITE_SETTING_KEYS, type SiteContent } from "./site-copy";
import type {
  AdminCustomer,
  AdminOverview,
  CheckinPass,
  ContactSubmission,
  GalleryImage,
  SponsorshipApplication,
  SponsorshipStatus,
  SponsorshipTier,
  VendorApplication,
  WaitlistEntry,
} from "./types";
import { isSponsorshipStatus, isSponsorshipTier } from "./validate";
import { isUniqueViolation } from "./sql";
import { defaultAffiliationForSponsorshipTier, normalizeAffiliationBadge } from "./affiliation";
import { findMemberForSponsorship } from "./affiliation-store";
import { isFounderRecord } from "./founder";

function now() {
  return new Date().toISOString();
}

function num(value: unknown, fallback = 0) {
  return asNumber(value, fallback);
}

function asIso(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
  const text = String(value ?? "").trim();
  if (!text) return "";
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  return text;
}

export async function insertContactSubmission(input: {
  name: string;
  email: string;
  category: string;
  message: string;
  userId: number | null;
  ipHash: string | null;
}) {
  const sql = await getDb();
  const recent = await sql.one<{ n: number | string }>(
    `SELECT COUNT(*) AS n FROM contact_submissions WHERE email = ? AND created_at > ?`,
    [input.email, new Date(Date.now() - 10 * 60 * 1000).toISOString()],
  );
  if (num(recent?.n) >= 3) throw new StoreError(429, "Please wait a few minutes before sending another message.");
  const id = await sql.insert(
    `INSERT INTO contact_submissions (name, email, category, message, user_id, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [input.name, input.email, input.category, input.message, input.userId, input.ipHash, now()],
  );
  return id;
}

export async function listContactSubmissions(category?: string): Promise<ContactSubmission[]> {
  const sql = await getDb();
  const rows = category
    ? await sql.all<{
        id: number | string;
        name: string;
        email: string;
        category: string;
        message: string;
        created_at: string;
        read_at: string | null;
        resolved_at: string | null;
      }>(`SELECT * FROM contact_submissions WHERE category = ? ORDER BY created_at DESC, id DESC`, [category])
    : await sql.all<{
        id: number | string;
        name: string;
        email: string;
        category: string;
        message: string;
        created_at: string;
        read_at: string | null;
        resolved_at: string | null;
      }>(`SELECT * FROM contact_submissions ORDER BY created_at DESC, id DESC`);
  return rows.map((row) => ({
    id: num(row.id),
    name: row.name,
    email: row.email,
    category: row.category,
    message: row.message,
    createdAt: asIso(row.created_at) || row.created_at,
    readAt: row.read_at ? asIso(row.read_at) || row.read_at : null,
    resolvedAt: row.resolved_at ? asIso(row.resolved_at) || row.resolved_at : null,
  }));
}

export async function updateContactSubmission(id: number, patch: { read?: boolean; resolved?: boolean }) {
  const sql = await getDb();
  const existing = await sql.one<{ id: number | string }>(`SELECT id FROM contact_submissions WHERE id = ?`, [id]);
  if (!existing) throw new StoreError(404, "That inquiry could not be found.");
  if (patch.read) await sql.run(`UPDATE contact_submissions SET read_at = COALESCE(read_at, ?) WHERE id = ?`, [now(), id]);
  if (patch.resolved === true) {
    await sql.run(`UPDATE contact_submissions SET resolved_at = ?, read_at = COALESCE(read_at, ?) WHERE id = ?`, [now(), now(), id]);
  }
  if (patch.resolved === false) await sql.run(`UPDATE contact_submissions SET resolved_at = NULL WHERE id = ?`, [id]);
}

export async function deleteContactSubmission(id: number) {
  const sql = await getDb();
  const existing = await sql.one<{ id: number | string }>(`SELECT id FROM contact_submissions WHERE id = ?`, [id]);
  if (!existing) throw new StoreError(404, "That inquiry could not be found.");
  await sql.run(`DELETE FROM contact_submissions WHERE id = ?`, [id]);
}

export async function joinWaitlist(input: { eventId: number; userId: number | null; name: string; email: string }) {
  const sql = await getDb();
  const event = await sql.one<{
    id: number | string;
    is_sample: number | string;
    published: number | string | null;
    canceled_at: string | null;
    capacity: number | string | null;
  }>(`SELECT id, is_sample, published, canceled_at, capacity FROM events WHERE id = ?`, [input.eventId]);
  if (!event || num(event.is_sample) === 1 || (event.published != null && num(event.published) !== 1)) {
    throw new StoreError(404, "That event could not be found.");
  }
  if (event.canceled_at) throw new StoreError(409, "This event was canceled.");
  const capacity = event.capacity == null || event.capacity === "" ? null : num(event.capacity);
  if (capacity == null) throw new StoreError(400, "This event does not have a waitlist.");
  const going = await sql.one<{ n: number | string }>(`SELECT COUNT(*) AS n FROM rsvps WHERE event_id = ? AND status = 'going'`, [input.eventId]);
  if (num(going?.n) < capacity) throw new StoreError(400, "Spots are still open. RSVP Going instead of joining the waitlist.");
  try {
    await sql.insert(`INSERT INTO event_waitlist (event_id, user_id, name, email, created_at) VALUES (?, ?, ?, ?, ?)`, [
      input.eventId,
      input.userId,
      input.name,
      input.email,
      now(),
    ]);
    return { alreadyJoined: false };
  } catch (error) {
    if (isUniqueViolation(error)) return { alreadyJoined: true };
    throw error;
  }
}

export async function listWaitlist(eventId: number): Promise<WaitlistEntry[]> {
  const sql = await getDb();
  const rows = await sql.all<{
    id: number | string;
    event_id: number | string;
    user_id: number | string | null;
    name: string;
    email: string;
    created_at: string;
  }>(`SELECT * FROM event_waitlist WHERE event_id = ? ORDER BY created_at ASC, id ASC`, [eventId]);
  return rows.map((row) => ({
    id: num(row.id),
    eventId: num(row.event_id),
    userId: row.user_id == null ? null : num(row.user_id),
    name: row.name,
    email: row.email,
    createdAt: asIso(row.created_at) || row.created_at,
  }));
}

export async function submitVendorApplication(input: {
  eventId: number;
  name: string;
  email: string;
  businessName: string;
  phone: string | null;
  details: string;
}) {
  const sql = await getDb();
  const event = await sql.one<{
    id: number | string;
    is_sample: number | string;
    published: number | string | null;
    canceled_at: string | null;
    vendor_registration_open: number | string | null;
  }>(`SELECT id, is_sample, published, canceled_at, vendor_registration_open FROM events WHERE id = ?`, [input.eventId]);
  if (!event || num(event.is_sample) === 1 || (event.published != null && num(event.published) !== 1)) {
    throw new StoreError(404, "That event could not be found.");
  }
  if (event.canceled_at) throw new StoreError(409, "This event was canceled.");
  if (num(event.vendor_registration_open) !== 1) throw new StoreError(403, "Vendor registration is closed for this event.");
  const recent = await sql.one<{ n: number | string }>(
    `SELECT COUNT(*) AS n FROM event_vendor_applications WHERE event_id = ? AND email = ? AND created_at > ?`,
    [input.eventId, input.email, new Date(Date.now() - 30 * 60 * 1000).toISOString()],
  );
  if (num(recent?.n) >= 1) throw new StoreError(429, "You already sent a vendor application for this event.");
  return sql.insert(
    `INSERT INTO event_vendor_applications (event_id, name, email, business_name, phone, details, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
    [input.eventId, input.name, input.email, input.businessName, input.phone, input.details, now()],
  );
}

export async function listVendorApplications(eventId?: number): Promise<VendorApplication[]> {
  const sql = await getDb();
  const rows = eventId
    ? await sql.all<{
        id: number | string;
        event_id: number | string;
        name: string;
        email: string;
        business_name: string;
        phone: string | null;
        details: string;
        status: string;
        created_at: string;
      }>(`SELECT * FROM event_vendor_applications WHERE event_id = ? ORDER BY created_at DESC, id DESC`, [eventId])
    : await sql.all<{
        id: number | string;
        event_id: number | string;
        name: string;
        email: string;
        business_name: string;
        phone: string | null;
        details: string;
        status: string;
        created_at: string;
      }>(`SELECT * FROM event_vendor_applications ORDER BY created_at DESC, id DESC`);
  return rows.map((row) => ({
    id: num(row.id),
    eventId: num(row.event_id),
    name: row.name,
    email: row.email,
    businessName: row.business_name,
    phone: row.phone,
    details: row.details,
    status: row.status,
    createdAt: asIso(row.created_at) || row.created_at,
  }));
}

export async function updateVendorApplication(id: number, status: string) {
  const sql = await getDb();
  const existing = await sql.one<{ id: number | string }>(`SELECT id FROM event_vendor_applications WHERE id = ?`, [id]);
  if (!existing) throw new StoreError(404, "That vendor application could not be found.");
  await sql.run(`UPDATE event_vendor_applications SET status = ? WHERE id = ?`, [status, id]);
}

export async function listGalleryImages(eventId: number): Promise<GalleryImage[]> {
  const sql = await getDb();
  const rows = await sql.all<{
    id: number | string;
    event_id: number | string;
    image: string;
    caption: string | null;
    created_at: string;
  }>(`SELECT * FROM event_gallery_images WHERE event_id = ? ORDER BY id ASC`, [eventId]);
  return rows.map((row) => ({
    id: num(row.id),
    eventId: num(row.event_id),
    image: row.image,
    caption: row.caption,
    createdAt: asIso(row.created_at) || row.created_at,
  }));
}

export async function addGalleryImage(eventId: number, image: string, caption: string | null) {
  const sql = await getDb();
  const event = await sql.one<{ id: number | string }>(`SELECT id FROM events WHERE id = ?`, [eventId]);
  if (!event) throw new StoreError(404, "That event could not be found.");
  const count = await sql.one<{ n: number | string }>(`SELECT COUNT(*) AS n FROM event_gallery_images WHERE event_id = ?`, [eventId]);
  if (num(count?.n) >= 24) throw new StoreError(400, "This event already has 24 gallery photos.");
  const id = await sql.insert(`INSERT INTO event_gallery_images (event_id, image, caption, created_at) VALUES (?, ?, ?, ?)`, [
    eventId,
    image,
    caption,
    now(),
  ]);
  return id;
}

export async function deleteGalleryImage(id: number) {
  const sql = await getDb();
  const existing = await sql.one<{ id: number | string }>(`SELECT id FROM event_gallery_images WHERE id = ?`, [id]);
  if (!existing) throw new StoreError(404, "That photo could not be found.");
  await sql.run(`DELETE FROM event_gallery_images WHERE id = ?`, [id]);
}

export async function lookupCheckin(token: string): Promise<CheckinPass | null> {
  const sql = await getDb();
  const row = await sql.one<{
    checkin_token: string;
    checked_in_at: string | null;
    title: string;
    slug: string;
    name: string;
    status: string;
  }>(
    `SELECT r.checkin_token, r.checked_in_at, e.title, e.slug, u.name, r.status
     FROM rsvps r
     JOIN events e ON e.id = r.event_id
     JOIN users u ON u.id = r.user_id
     WHERE r.checkin_token = ?`,
    [token],
  );
  if (!row || row.status !== "going") return null;
  return {
    token: row.checkin_token,
    eventTitle: row.title,
    eventSlug: row.slug,
    attendeeName: row.name,
    checkedInAt: row.checked_in_at ? asIso(row.checked_in_at) || row.checked_in_at : null,
  };
}

export async function recordCheckin(token: string) {
  const pass = await lookupCheckin(token);
  if (!pass) throw new StoreError(404, "That check-in pass could not be found.");
  if (pass.checkedInAt) return { ...pass, alreadyCheckedIn: true };
  const sql = await getDb();
  const stamped = now();
  await sql.run(`UPDATE rsvps SET checked_in_at = ? WHERE checkin_token = ? AND checked_in_at IS NULL`, [stamped, token]);
  return { ...pass, checkedInAt: stamped, alreadyCheckedIn: false };
}

export async function getSiteContent(): Promise<SiteContent> {
  const sql = await getDb();
  const rows = await sql.all<{ key: string; value: string }>(`SELECT key, value FROM site_settings`);
  const map = new Map(rows.map((row) => [row.key, row.value]));
  return {
    heroHeadline: map.get(SITE_SETTING_KEYS.heroHeadline)?.trim() || DEFAULT_SITE_CONTENT.heroHeadline,
    heroDescription: map.get(SITE_SETTING_KEYS.heroDescription)?.trim() || DEFAULT_SITE_CONTENT.heroDescription,
    announcementBar: map.get(SITE_SETTING_KEYS.announcementBar)?.trim() || DEFAULT_SITE_CONTENT.announcementBar,
    aboutHeadline: map.get(SITE_SETTING_KEYS.aboutHeadline)?.trim() || DEFAULT_SITE_CONTENT.aboutHeadline,
    aboutCopy: map.get(SITE_SETTING_KEYS.aboutCopy)?.trim() || DEFAULT_SITE_CONTENT.aboutCopy,
  };
}

export async function saveSiteContent(content: SiteContent) {
  const sql = await getDb();
  const entries: Array<[string, string]> = [
    [SITE_SETTING_KEYS.heroHeadline, content.heroHeadline],
    [SITE_SETTING_KEYS.heroDescription, content.heroDescription],
    [SITE_SETTING_KEYS.announcementBar, content.announcementBar],
    [SITE_SETTING_KEYS.aboutHeadline, content.aboutHeadline],
    [SITE_SETTING_KEYS.aboutCopy, content.aboutCopy],
  ];
  for (const [key, value] of entries) {
    await sql.run(
      `INSERT INTO site_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [key, value],
    );
  }
  return getSiteContent();
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const sql = await getDb();
  const count = async (query: string) => num((await sql.one<{ n: number | string }>(query))?.n);
  return {
    accounts: await count(`SELECT COUNT(*) AS n FROM users`),
    publishedEvents: await count(`SELECT COUNT(*) AS n FROM events WHERE is_sample = 0 AND COALESCE(published, 1) = 1`),
    rsvps: await count(`SELECT COUNT(*) AS n FROM rsvps`),
    waitlists: await count(`SELECT COUNT(*) AS n FROM event_waitlist`),
    subscribers: await count(`SELECT COUNT(*) AS n FROM event_notification_subscribers`),
    inquiries: await count(`SELECT COUNT(*) AS n FROM contact_submissions`),
    vendorApplications: await count(`SELECT COUNT(*) AS n FROM event_vendor_applications`),
    sponsorshipApplications: await count(`SELECT COUNT(*) AS n FROM sponsorship_applications`),
  };
}

type SponsorshipRow = {
  id: number | string;
  name: string;
  email: string;
  phone: string | null;
  tier: string;
  instagram: string | null;
  tiktok: string | null;
  youtube: string | null;
  location: string;
  details: string;
  pitch: string;
  conduct_agreed: number | string;
  status: string;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  user_id: number | string | null;
};

function mapSponsorship(row: SponsorshipRow): SponsorshipApplication {
  const tier: SponsorshipTier = isSponsorshipTier(row.tier) ? row.tier : "ambassador";
  const status: SponsorshipStatus = isSponsorshipStatus(row.status) ? row.status : "pending";
  return {
    id: num(row.id),
    name: row.name,
    email: row.email,
    phone: row.phone,
    tier,
    instagram: row.instagram,
    tiktok: row.tiktok,
    youtube: row.youtube,
    location: row.location,
    details: row.details,
    pitch: row.pitch,
    conductAgreed: num(row.conduct_agreed) === 1,
    status,
    adminNotes: row.admin_notes,
    createdAt: asIso(row.created_at) || row.created_at,
    updatedAt: asIso(row.updated_at) || row.updated_at,
    matchedMember: null,
    defaultAffiliationBadge: defaultAffiliationForSponsorshipTier(tier),
  };
}

export async function insertSponsorshipApplication(input: {
  name: string;
  email: string;
  phone: string | null;
  tier: SponsorshipTier;
  instagram: string | null;
  tiktok: string | null;
  youtube: string | null;
  location: string;
  details: string;
  pitch: string;
  userId: number | null;
  ipHash: string | null;
}) {
  const sql = await getDb();
  const recent = await sql.one<{ n: number | string }>(
    `SELECT COUNT(*) AS n FROM sponsorship_applications WHERE email = ? AND created_at > ?`,
    [input.email, new Date(Date.now() - 30 * 60 * 1000).toISOString()],
  );
  if (num(recent?.n) >= 1) throw new StoreError(429, "You already sent a sponsorship application. OTI will follow up by email.");
  const stamped = now();
  return sql.insert(
    `INSERT INTO sponsorship_applications (
        name, email, phone, tier, instagram, tiktok, youtube, location, details, pitch,
        conduct_agreed, status, admin_notes, user_id, ip_hash, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'pending', NULL, ?, ?, ?, ?)`,
    [
      input.name,
      input.email,
      input.phone,
      input.tier,
      input.instagram,
      input.tiktok,
      input.youtube,
      input.location,
      input.details,
      input.pitch,
      input.userId,
      input.ipHash,
      stamped,
      stamped,
    ],
  );
}

export async function listSponsorshipApplications(filters?: { status?: string; tier?: string }): Promise<SponsorshipApplication[]> {
  const sql = await getDb();
  const clauses: string[] = [];
  const params: Array<string> = [];
  if (filters?.status && isSponsorshipStatus(filters.status)) {
    clauses.push("status = ?");
    params.push(filters.status);
  }
  if (filters?.tier && isSponsorshipTier(filters.tier)) {
    clauses.push("tier = ?");
    params.push(filters.tier);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = await sql.all<SponsorshipRow>(
    `SELECT * FROM sponsorship_applications ${where} ORDER BY created_at DESC, id DESC`,
    params,
  );
  const applications: SponsorshipApplication[] = [];
  for (const row of rows) {
    const application = mapSponsorship(row);
    application.matchedMember = await findMemberForSponsorship({
      userId: row.user_id == null ? null : num(row.user_id),
      email: row.email,
      handles: [row.instagram, row.tiktok, row.youtube],
    });
    applications.push(application);
  }
  return applications;
}

export async function updateSponsorshipApplication(
  id: number,
  patch: { status?: SponsorshipStatus | null; adminNotes?: string | null },
) {
  const sql = await getDb();
  const existing = await sql.one<{ id: number | string }>(`SELECT id FROM sponsorship_applications WHERE id = ?`, [id]);
  if (!existing) throw new StoreError(404, "That sponsorship application could not be found.");
  if (patch.status) {
    await sql.run(`UPDATE sponsorship_applications SET status = ?, updated_at = ? WHERE id = ?`, [patch.status, now(), id]);
  }
  if (patch.adminNotes !== undefined) {
    await sql.run(`UPDATE sponsorship_applications SET admin_notes = ?, updated_at = ? WHERE id = ?`, [patch.adminNotes, now(), id]);
  }
}

export async function listAdminCustomers(): Promise<AdminCustomer[]> {
  const sql = await getDb();
  const rows = await sql.all<{
    id: number | string;
    name: string;
    email: string;
    username: string | null;
    display_name: string | null;
    affiliation_badge: string | null;
    staff_role: string | null;
    created_at: string;
    rsvp_count: number | string | null;
    order_count: number | string | null;
  }>(
    `SELECT u.id, u.name, u.email, u.username, u.display_name, u.affiliation_badge, u.created_at, s.role AS staff_role,
            (SELECT COUNT(*) FROM rsvps r WHERE r.user_id = u.id) AS rsvp_count,
            (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count
     FROM users u
     LEFT JOIN staff_roles s ON s.user_id = u.id
     ORDER BY u.created_at DESC, u.id DESC`,
  );
  return rows.map((row) => ({
    id: num(row.id),
    name: row.name,
    email: row.email,
    username: row.username?.trim() || null,
    displayName: row.display_name?.trim() || row.name,
    createdAt: asIso(row.created_at) || row.created_at,
    rsvpCount: num(row.rsvp_count),
    orderCount: num(row.order_count),
    isFounder: isFounderRecord({ email: row.email, staffRole: row.staff_role }),
    affiliationBadge: normalizeAffiliationBadge(row.affiliation_badge),
  }));
}

export async function exportBackup() {
  const sql = await getDb();
  const events = await sql.all(`SELECT * FROM events ORDER BY id`);
  const rsvps = await sql.all(
    `SELECT r.id, r.user_id, r.event_id, r.status, r.created_at, r.reminder_sent_at, r.checkin_token, r.checked_in_at, u.email, u.name
     FROM rsvps r JOIN users u ON u.id = r.user_id ORDER BY r.id`,
  );
  const waitlists = await sql.all(`SELECT * FROM event_waitlist ORDER BY id`);
  const subscribers = await sql.all(`SELECT id, email, created_at FROM event_notification_subscribers ORDER BY id`);
  const inquiries = await sql.all(`SELECT id, name, email, category, message, created_at, read_at, resolved_at FROM contact_submissions ORDER BY id`);
  const vendors = await sql.all(`SELECT * FROM event_vendor_applications ORDER BY id`);
  const sponsorships = await sql.all(
    `SELECT id, name, email, phone, tier, instagram, tiktok, youtube, location, details, pitch, conduct_agreed, status, admin_notes, created_at, updated_at
     FROM sponsorship_applications ORDER BY id`,
  );
  const settings = await sql.all(`SELECT key, value FROM site_settings ORDER BY key`);
  const gallery = await sql.all(`SELECT id, event_id, caption, created_at FROM event_gallery_images ORDER BY id`);
  return {
    exportedAt: now(),
    events,
    rsvps,
    waitlists,
    subscribers,
    inquiries,
    vendorApplications: vendors,
    sponsorshipApplications: sponsorships,
    siteSettings: settings,
    galleryImages: gallery,
  };
}

export async function getAdminTotp(userId: number) {
  const sql = await getDb();
  return sql.one<{ user_id: number | string; secret: string; enabled: number | string; recovery_hashes: string }>(
    `SELECT user_id, secret, enabled, recovery_hashes FROM admin_totp WHERE user_id = ?`,
    [userId],
  );
}

export async function saveAdminTotp(userId: number, secret: string, recoveryHashes: string[]) {
  const sql = await getDb();
  await sql.run(
    `INSERT INTO admin_totp (user_id, secret, enabled, recovery_hashes, created_at) VALUES (?, ?, 0, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET secret = excluded.secret, enabled = 0, recovery_hashes = excluded.recovery_hashes, created_at = excluded.created_at`,
    [userId, secret, JSON.stringify(recoveryHashes), now()],
  );
}

export async function enableAdminTotp(userId: number) {
  const sql = await getDb();
  await sql.run(`UPDATE admin_totp SET enabled = 1 WHERE user_id = ?`, [userId]);
}

export async function disableAdminTotp(userId: number) {
  const sql = await getDb();
  await sql.run(`DELETE FROM admin_totp WHERE user_id = ?`, [userId]);
}

export async function saveRecoveryHashes(userId: number, hashes: string[]) {
  const sql = await getDb();
  await sql.run(`UPDATE admin_totp SET recovery_hashes = ? WHERE user_id = ?`, [JSON.stringify(hashes), userId]);
}

export async function createTwoFactorChallenge(userId: number) {
  const sql = await getDb();
  const token = crypto.randomBytes(24).toString("hex");
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  await sql.run(`DELETE FROM admin_2fa_challenges WHERE user_id = ? OR expires_at < ?`, [userId, now()]);
  await sql.run(`INSERT INTO admin_2fa_challenges (token, user_id, expires_at) VALUES (?, ?, ?)`, [token, userId, expires]);
  return token;
}

export async function consumeTwoFactorChallenge(token: string) {
  const sql = await getDb();
  const row = await sql.one<{ user_id: number | string; expires_at: string }>(
    `SELECT user_id, expires_at FROM admin_2fa_challenges WHERE token = ?`,
    [token],
  );
  if (!row) return null;
  await sql.run(`DELETE FROM admin_2fa_challenges WHERE token = ?`, [token]);
  if (row.expires_at < now()) return null;
  return num(row.user_id);
}

export async function getUserById(userId: number) {
  const sql = await getDb();
  const row = await sql.one<{ id: number | string; name: string; email: string }>(`SELECT id, name, email FROM users WHERE id = ?`, [userId]);
  if (!row) return null;
  return { id: num(row.id), name: row.name, email: row.email };
}
