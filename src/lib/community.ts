import "server-only";

import bcrypt from "bcryptjs";
import { asNumber, isUniqueViolation, withTransaction } from "./sql";
import { StoreError, findAuthUser, getDb } from "./db";
import { deleteStoredImage, saveStoredImage } from "./image-store";
import { isUsernameReserved, RESERVED_USERNAME_ERROR } from "./reserved-usernames";
import { rejectIfNsfw } from "./nsfw-guard";
import { isFounderRecord } from "./founder";
import { normalizeAffiliationBadge } from "./affiliation";
import { getStaffRole } from "./staff";
import type {
  AnalyticsSettings,
  BuildSubmission,
  BuildSubmissionStatus,
  CommunityAuthor,
  GarageLog,
  GarageVehicle,
  MediaItem,
  PublicMemberProfile,
  UserProfile,
} from "./types";

function now() {
  return new Date().toISOString();
}

function num(value: unknown, fallback = 0) {
  return asNumber(value, fallback);
}

function flag(value: unknown) {
  return num(value) === 1;
}

function asIso(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
  const text = String(value ?? "").trim();
  if (!text) return "";
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  return text;
}

function optionalInt(value: unknown) {
  if (value == null || value === "") return null;
  const parsed = num(value, Number.NaN);
  return Number.isFinite(parsed) ? parsed : null;
}

function textOrNull(value: unknown) {
  const text = String(value ?? "").trim();
  return text || null;
}

type ProfileRow = {
  id: number | string;
  name: string;
  email: string;
  username: string | null;
  display_name: string | null;
  bio: string | null;
  avatar_image_id: number | string | null;
  instagram: string | null;
  tiktok: string | null;
  youtube: string | null;
  website: string | null;
  profile_public: number | string | null;
  event_reminders_opt_out: number | string | null;
  notify_products: number | string | null;
  accepts_dms: number | string | null;
  community_muted: number | string | null;
  affiliation_badge: string | null;
  deleted_at: string | null;
};

function mapProfile(row: ProfileRow): UserProfile {
  return {
    id: num(row.id),
    name: row.name,
    email: row.email,
    username: textOrNull(row.username),
    displayName: textOrNull(row.display_name) || row.name,
    bio: row.bio?.trim() || "",
    avatarImageId: optionalInt(row.avatar_image_id),
    instagram: textOrNull(row.instagram),
    tiktok: textOrNull(row.tiktok),
    youtube: textOrNull(row.youtube),
    website: textOrNull(row.website),
    profilePublic: flag(row.profile_public),
    notifyEvents: !flag(row.event_reminders_opt_out),
    notifyProducts: row.notify_products == null ? true : flag(row.notify_products),
    acceptsDms: row.accepts_dms == null ? true : flag(row.accepts_dms),
    communityMuted: flag(row.community_muted),
    isFounder: false,
    affiliationBadge: normalizeAffiliationBadge(row.affiliation_badge),
  };
}

async function staffRolesByUserId(userIds: number[]) {
  const unique = [...new Set(userIds.filter((id) => id > 0))];
  const map = new Map<number, string>();
  if (unique.length === 0) return map;
  const sql = await getDb();
  const placeholders = unique.map(() => "?").join(", ");
  const rows = await sql.all<{ user_id: number | string; role: string }>(
    `SELECT user_id, role FROM staff_roles WHERE user_id IN (${placeholders})`,
    unique,
  );
  for (const row of rows) map.set(num(row.user_id), row.role);
  return map;
}

function founderForProfile(row: Pick<ProfileRow, "id" | "email">, staffRole: string | null | undefined) {
  return isFounderRecord({ email: row.email, staffRole: staffRole ?? null });
}

const PROFILE_SELECT = `SELECT id, name, email, username, display_name, bio, avatar_image_id, instagram, tiktok, youtube, website,
  profile_public, event_reminders_opt_out, notify_products, accepts_dms, community_muted, affiliation_badge, deleted_at FROM users`;

export async function getUserProfile(userId: number): Promise<UserProfile | null> {
  const sql = await getDb();
  const row = await sql.one<ProfileRow>(`${PROFILE_SELECT} WHERE id = ?`, [userId]);
  if (!row || row.deleted_at) return null;
  const profile = mapProfile(row);
  const role = await getStaffRole({ id: profile.id, email: profile.email });
  return { ...profile, isFounder: role === "owner" };
}

export async function updateUserProfile(
  userId: number,
  input: {
    displayName: string;
    username: string | null;
    bio: string;
    instagram: string | null;
    tiktok: string | null;
    youtube: string | null;
    website: string | null;
    profilePublic: boolean;
    avatarDataUrl?: string | null;
  },
) {
  const sql = await getDb();
  const current = await getUserProfile(userId);
  if (!current) throw new StoreError(404, "That account could not be found.");
  if (input.profilePublic && !input.username) {
    throw new StoreError(400, "Choose a username before making your profile public.");
  }
  if (input.username) {
    const role = await getStaffRole({ id: userId, email: current.email });
    if (isUsernameReserved(input.username, { isOwner: role === "owner" })) {
      throw new StoreError(400, RESERVED_USERNAME_ERROR);
    }
  }
  await rejectIfNsfw(userId, "profile", [
    input.displayName,
    input.username,
    input.bio,
    input.instagram,
    input.tiktok,
    input.youtube,
    input.website,
  ]);
  let avatarId = current.avatarImageId;
  if (input.avatarDataUrl) {
    avatarId = await saveStoredImage("avatar", userId, input.avatarDataUrl);
  }
  try {
    await sql.run(
      `UPDATE users
       SET display_name = ?, username = ?, bio = ?, instagram = ?, tiktok = ?, youtube = ?, website = ?, profile_public = ?, avatar_image_id = ?, name = ?
       WHERE id = ?`,
      [
        input.displayName,
        input.username,
        input.bio || null,
        input.instagram,
        input.tiktok,
        input.youtube,
        input.website,
        input.profilePublic ? 1 : 0,
        avatarId,
        input.displayName,
        userId,
      ],
    );
  } catch (error) {
    if (isUniqueViolation(error)) throw new StoreError(409, "That username is already taken.");
    throw error;
  }
  if (input.avatarDataUrl && current.avatarImageId && current.avatarImageId !== avatarId) {
    await deleteStoredImage(current.avatarImageId);
  }
  const saved = await getUserProfile(userId);
  if (!saved) throw new StoreError(500, "Could not save the profile.");
  return saved;
}

export async function updateNotificationPreferences(userId: number, input: { notifyEvents: boolean; notifyProducts: boolean }) {
  const sql = await getDb();
  const current = await getUserProfile(userId);
  if (!current) throw new StoreError(404, "That account could not be found.");
  await sql.run(`UPDATE users SET event_reminders_opt_out = ?, notify_products = ? WHERE id = ?`, [
    input.notifyEvents ? 0 : 1,
    input.notifyProducts ? 1 : 0,
    userId,
  ]);
  const saved = await getUserProfile(userId);
  if (!saved) throw new StoreError(500, "Could not save notification preferences.");
  return saved;
}

export async function updateMessagingPreferences(userId: number, acceptsDms: boolean) {
  const sql = await getDb();
  const current = await getUserProfile(userId);
  if (!current) throw new StoreError(404, "That account could not be found.");
  await sql.run(`UPDATE users SET accepts_dms = ? WHERE id = ?`, [acceptsDms ? 1 : 0, userId]);
  const saved = await getUserProfile(userId);
  if (!saved) throw new StoreError(500, "Could not save messaging preferences.");
  return saved;
}

async function vehiclePhotos(vehicleId: number) {
  const sql = await getDb();
  const rows = await sql.all<{ image_id: number | string }>(
    `SELECT image_id FROM garage_vehicle_photos WHERE vehicle_id = ? ORDER BY sort_order ASC, id ASC`,
    [vehicleId],
  );
  return rows.map((row) => num(row.image_id));
}

async function vehicleLogs(vehicleId: number): Promise<GarageLog[]> {
  const sql = await getDb();
  const rows = await sql.all<{
    id: number | string;
    vehicle_id: number | string;
    title: string;
    body: string;
    logged_at: string;
    created_at: string;
  }>(`SELECT * FROM garage_build_logs WHERE vehicle_id = ? ORDER BY logged_at DESC, id DESC`, [vehicleId]);
  return rows.map((row) => ({
    id: num(row.id),
    vehicleId: num(row.vehicle_id),
    title: row.title,
    body: row.body,
    loggedAt: asIso(row.logged_at) || row.logged_at,
    createdAt: asIso(row.created_at) || row.created_at,
  }));
}

async function mapVehicle(row: {
  id: number | string;
  user_id: number | string;
  year: number | string | null;
  make: string;
  model: string;
  trim: string | null;
  horsepower: number | string | null;
  specs: string | null;
  modifications: string | null;
  created_at: string;
  updated_at: string;
}): Promise<GarageVehicle> {
  const id = num(row.id);
  return {
    id,
    userId: num(row.user_id),
    year: optionalInt(row.year),
    make: row.make,
    model: row.model,
    trim: textOrNull(row.trim),
    horsepower: optionalInt(row.horsepower),
    specs: textOrNull(row.specs),
    modifications: textOrNull(row.modifications),
    photoIds: await vehiclePhotos(id),
    logs: await vehicleLogs(id),
    createdAt: asIso(row.created_at) || row.created_at,
    updatedAt: asIso(row.updated_at) || row.updated_at,
  };
}

export async function listGarageVehicles(userId: number): Promise<GarageVehicle[]> {
  const sql = await getDb();
  const rows = await sql.all<{
    id: number | string;
    user_id: number | string;
    year: number | string | null;
    make: string;
    model: string;
    trim: string | null;
    horsepower: number | string | null;
    specs: string | null;
    modifications: string | null;
    created_at: string;
    updated_at: string;
  }>(`SELECT * FROM garage_vehicles WHERE user_id = ? ORDER BY id DESC`, [userId]);
  const vehicles: GarageVehicle[] = [];
  for (const row of rows) vehicles.push(await mapVehicle(row));
  return vehicles;
}

export async function getGarageVehicle(userId: number, vehicleId: number) {
  const sql = await getDb();
  const row = await sql.one<{
    id: number | string;
    user_id: number | string;
    year: number | string | null;
    make: string;
    model: string;
    trim: string | null;
    horsepower: number | string | null;
    specs: string | null;
    modifications: string | null;
    created_at: string;
    updated_at: string;
  }>(`SELECT * FROM garage_vehicles WHERE id = ? AND user_id = ?`, [vehicleId, userId]);
  return row ? mapVehicle(row) : null;
}

export async function createGarageVehicle(
  userId: number,
  input: {
    year: number | null;
    make: string;
    model: string;
    trim: string | null;
    horsepower: number | null;
    specs: string | null;
    modifications: string | null;
  },
) {
  const sql = await getDb();
  const count = await sql.one<{ n: number | string }>(`SELECT COUNT(*) AS n FROM garage_vehicles WHERE user_id = ?`, [userId]);
  if (num(count?.n) >= 12) throw new StoreError(400, "My Garage can hold 12 vehicles.");
  const stamped = now();
  const id = await sql.insert(
    `INSERT INTO garage_vehicles (user_id, year, make, model, trim, horsepower, specs, modifications, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, input.year, input.make, input.model, input.trim, input.horsepower, input.specs, input.modifications, stamped, stamped],
  );
  const vehicle = await getGarageVehicle(userId, id);
  if (!vehicle) throw new StoreError(500, "Could not save that vehicle.");
  return vehicle;
}

export async function updateGarageVehicle(
  userId: number,
  vehicleId: number,
  input: {
    year: number | null;
    make: string;
    model: string;
    trim: string | null;
    horsepower: number | null;
    specs: string | null;
    modifications: string | null;
  },
) {
  const existing = await getGarageVehicle(userId, vehicleId);
  if (!existing) throw new StoreError(404, "That vehicle could not be found.");
  const sql = await getDb();
  await sql.run(
    `UPDATE garage_vehicles
     SET year = ?, make = ?, model = ?, trim = ?, horsepower = ?, specs = ?, modifications = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
    [input.year, input.make, input.model, input.trim, input.horsepower, input.specs, input.modifications, now(), vehicleId, userId],
  );
  const vehicle = await getGarageVehicle(userId, vehicleId);
  if (!vehicle) throw new StoreError(500, "Could not update that vehicle.");
  return vehicle;
}

export async function deleteGarageVehicle(userId: number, vehicleId: number) {
  const existing = await getGarageVehicle(userId, vehicleId);
  if (!existing) throw new StoreError(404, "That vehicle could not be found.");
  const sql = await getDb();
  await sql.run(`DELETE FROM garage_build_logs WHERE vehicle_id = ?`, [vehicleId]);
  await sql.run(`DELETE FROM garage_vehicle_photos WHERE vehicle_id = ?`, [vehicleId]);
  await sql.run(`DELETE FROM garage_vehicles WHERE id = ? AND user_id = ?`, [vehicleId, userId]);
  for (const imageId of existing.photoIds) await deleteStoredImage(imageId);
}

export async function addGaragePhoto(userId: number, vehicleId: number, dataUrl: string) {
  const existing = await getGarageVehicle(userId, vehicleId);
  if (!existing) throw new StoreError(404, "That vehicle could not be found.");
  if (existing.photoIds.length >= 8) throw new StoreError(400, "Each vehicle can hold 8 photos.");
  const imageId = await saveStoredImage("garage", userId, dataUrl);
  const sql = await getDb();
  await sql.insert(`INSERT INTO garage_vehicle_photos (vehicle_id, image_id, sort_order, created_at) VALUES (?, ?, ?, ?)`, [
    vehicleId,
    imageId,
    existing.photoIds.length,
    now(),
  ]);
  await sql.run(`UPDATE garage_vehicles SET updated_at = ? WHERE id = ?`, [now(), vehicleId]);
  return getGarageVehicle(userId, vehicleId);
}

export async function deleteGaragePhoto(userId: number, vehicleId: number, imageId: number) {
  const existing = await getGarageVehicle(userId, vehicleId);
  if (!existing) throw new StoreError(404, "That vehicle could not be found.");
  if (!existing.photoIds.includes(imageId)) throw new StoreError(404, "That photo could not be found.");
  const sql = await getDb();
  await sql.run(`DELETE FROM garage_vehicle_photos WHERE vehicle_id = ? AND image_id = ?`, [vehicleId, imageId]);
  await deleteStoredImage(imageId);
  return getGarageVehicle(userId, vehicleId);
}

export async function addGarageLog(userId: number, vehicleId: number, input: { title: string; body: string; loggedAt: string }) {
  const existing = await getGarageVehicle(userId, vehicleId);
  if (!existing) throw new StoreError(404, "That vehicle could not be found.");
  const sql = await getDb();
  await sql.insert(`INSERT INTO garage_build_logs (vehicle_id, title, body, logged_at, created_at) VALUES (?, ?, ?, ?, ?)`, [
    vehicleId,
    input.title,
    input.body,
    input.loggedAt,
    now(),
  ]);
  return getGarageVehicle(userId, vehicleId);
}

export async function deleteGarageLog(userId: number, vehicleId: number, logId: number) {
  const existing = await getGarageVehicle(userId, vehicleId);
  if (!existing) throw new StoreError(404, "That vehicle could not be found.");
  const sql = await getDb();
  const log = await sql.one<{ id: number | string }>(`SELECT id FROM garage_build_logs WHERE id = ? AND vehicle_id = ?`, [logId, vehicleId]);
  if (!log) throw new StoreError(404, "That build log could not be found.");
  await sql.run(`DELETE FROM garage_build_logs WHERE id = ?`, [logId]);
  return getGarageVehicle(userId, vehicleId);
}

export async function listPublicGarages(): Promise<PublicMemberProfile[]> {
  const sql = await getDb();
  const rows = await sql.all<ProfileRow>(
    `${PROFILE_SELECT} WHERE deleted_at IS NULL AND COALESCE(profile_public, 0) = 1 AND username IS NOT NULL AND username != '' ORDER BY username ASC`,
  );
  const members: PublicMemberProfile[] = [];
  const staffRoles = await staffRolesByUserId(rows.map((row) => num(row.id)));
  for (const row of rows) {
    members.push({
      username: row.username as string,
      displayName: textOrNull(row.display_name) || row.name,
      bio: row.bio?.trim() || "",
      avatarImageId: optionalInt(row.avatar_image_id),
      instagram: textOrNull(row.instagram),
      tiktok: textOrNull(row.tiktok),
      youtube: textOrNull(row.youtube),
      website: textOrNull(row.website),
      vehicles: await listGarageVehicles(num(row.id)),
      acceptsDms: row.accepts_dms == null ? true : flag(row.accepts_dms),
      isFounder: founderForProfile(row, staffRoles.get(num(row.id))),
      affiliationBadge: normalizeAffiliationBadge(row.affiliation_badge),
    });
  }
  return members;
}

export async function getPublicMember(username: string): Promise<PublicMemberProfile | null> {
  const sql = await getDb();
  const row = await sql.one<ProfileRow>(`${PROFILE_SELECT} WHERE username = ?`, [username.trim().toLowerCase()]);
  if (!row || row.deleted_at || !flag(row.profile_public) || !row.username) return null;
  return {
    username: row.username,
    displayName: textOrNull(row.display_name) || row.name,
    bio: row.bio?.trim() || "",
    avatarImageId: optionalInt(row.avatar_image_id),
    instagram: textOrNull(row.instagram),
    tiktok: textOrNull(row.tiktok),
    youtube: textOrNull(row.youtube),
    website: textOrNull(row.website),
    vehicles: await listGarageVehicles(num(row.id)),
    acceptsDms: row.accepts_dms == null ? true : flag(row.accepts_dms),
    isFounder: founderForProfile(row, (await staffRolesByUserId([num(row.id)])).get(num(row.id))),
    affiliationBadge: normalizeAffiliationBadge(row.affiliation_badge),
  };
}

export async function getPublicMemberId(username: string) {
  const sql = await getDb();
  const row = await sql.one<{ id: number | string; deleted_at: string | null; profile_public: number | string | null; username: string | null }>(
    `SELECT id, deleted_at, profile_public, username FROM users WHERE username = ?`,
    [username.trim().toLowerCase()],
  );
  if (!row || row.deleted_at || !flag(row.profile_public) || !row.username) return null;
  return num(row.id);
}

async function submissionPhotos(submissionId: number) {
  const sql = await getDb();
  const rows = await sql.all<{ image_id: number | string }>(
    `SELECT image_id FROM build_submission_photos WHERE submission_id = ? ORDER BY sort_order ASC, id ASC`,
    [submissionId],
  );
  return rows.map((row) => num(row.image_id));
}

function mapSubmission(
  row: {
    id: number | string;
    user_id: number | string | null;
    owner_name: string;
    instagram: string | null;
    year: number | string | null;
    make: string;
    model: string;
    horsepower: number | string | null;
    engine_mods: string;
    suspension: string;
    wheels_tires: string;
    build_story: string;
    future_plans: string;
    featured_date: string | null;
    publishing_permission: number | string;
    status: string;
    admin_note: string | null;
    created_at: string;
    updated_at: string;
  },
  photoIds: number[],
): BuildSubmission {
  const status: BuildSubmissionStatus =
    row.status === "approved" || row.status === "declined" || row.status === "unpublished" ? row.status : "pending";
  return {
    id: num(row.id),
    userId: row.user_id == null ? null : num(row.user_id),
    ownerName: row.owner_name,
    instagram: textOrNull(row.instagram),
    year: optionalInt(row.year),
    make: row.make,
    model: row.model,
    horsepower: optionalInt(row.horsepower),
    engineMods: row.engine_mods,
    suspension: row.suspension,
    wheelsTires: row.wheels_tires,
    buildStory: row.build_story,
    futurePlans: row.future_plans,
    featuredDate: textOrNull(row.featured_date),
    publishingPermission: flag(row.publishing_permission),
    status,
    adminNote: textOrNull(row.admin_note),
    photoIds,
    createdAt: asIso(row.created_at) || row.created_at,
    updatedAt: asIso(row.updated_at) || row.updated_at,
    author: null,
  };
}

async function submissionAuthorsByUserId(userIds: number[]) {
  const unique = [...new Set(userIds.filter((id) => id > 0))];
  const map = new Map<number, CommunityAuthor>();
  if (unique.length === 0) return map;
  const sql = await getDb();
  const placeholders = unique.map(() => "?").join(", ");
  const rows = await sql.all<{
    id: number | string;
    name: string;
    email: string;
    username: string | null;
    display_name: string | null;
    avatar_image_id: number | string | null;
    profile_public: number | string | null;
    affiliation_badge: string | null;
    deleted_at: string | null;
    staff_role: string | null;
  }>(
    `SELECT u.id, u.name, u.email, u.username, u.display_name, u.avatar_image_id, u.profile_public, u.affiliation_badge, u.deleted_at, s.role AS staff_role
     FROM users u
     LEFT JOIN staff_roles s ON s.user_id = u.id
     WHERE u.id IN (${placeholders})`,
    unique,
  );
  for (const row of rows) {
    if (row.deleted_at) continue;
    const profilePublic = flag(row.profile_public) && Boolean(row.username);
    const isFounder = isFounderRecord({ email: row.email, staffRole: row.staff_role });
    const role = isFounder ? "owner" : row.staff_role === "admin" ? "admin" : row.staff_role === "editor" ? "staff" : null;
    map.set(num(row.id), {
      displayName: textOrNull(row.display_name) || row.name,
      username: profilePublic ? row.username : null,
      profilePublic,
      avatarImageId: profilePublic && row.avatar_image_id != null ? num(row.avatar_image_id) : null,
      role,
      isFounder,
      affiliationBadge: normalizeAffiliationBadge(row.affiliation_badge),
    });
  }
  return map;
}

async function withSubmissionAuthors(items: BuildSubmission[]) {
  const authors = await submissionAuthorsByUserId(items.map((item) => item.userId ?? 0));
  return items.map((item) => ({
    ...item,
    author: item.userId ? authors.get(item.userId) ?? null : null,
  }));
}

async function loadSubmission(id: number) {
  const sql = await getDb();
  const row = await sql.one<Parameters<typeof mapSubmission>[0]>(`SELECT * FROM build_submissions WHERE id = ?`, [id]);
  if (!row) return null;
  const mapped = mapSubmission(row, await submissionPhotos(id));
  const [withAuthor] = await withSubmissionAuthors([mapped]);
  return withAuthor ?? mapped;
}

export async function listApprovedSpotlights(): Promise<BuildSubmission[]> {
  const sql = await getDb();
  const rows = await sql.all<Parameters<typeof mapSubmission>[0]>(
    `SELECT * FROM build_submissions WHERE status = 'approved' ORDER BY COALESCE(featured_date, created_at) DESC, id DESC`,
  );
  const items: BuildSubmission[] = [];
  for (const row of rows) items.push(mapSubmission(row, await submissionPhotos(num(row.id))));
  return withSubmissionAuthors(items);
}

export async function listAdminSpotlights(): Promise<BuildSubmission[]> {
  const sql = await getDb();
  const rows = await sql.all<Parameters<typeof mapSubmission>[0]>(
    `SELECT * FROM build_submissions ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, id DESC`,
  );
  const items: BuildSubmission[] = [];
  for (const row of rows) items.push(mapSubmission(row, await submissionPhotos(num(row.id))));
  return withSubmissionAuthors(items);
}

export async function listUserSpotlights(userId: number): Promise<BuildSubmission[]> {
  const sql = await getDb();
  const rows = await sql.all<Parameters<typeof mapSubmission>[0]>(`SELECT * FROM build_submissions WHERE user_id = ? ORDER BY id DESC`, [userId]);
  const items: BuildSubmission[] = [];
  for (const row of rows) items.push(mapSubmission(row, await submissionPhotos(num(row.id))));
  return withSubmissionAuthors(items);
}

export async function createBuildSubmission(
  userId: number,
  input: {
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
  },
) {
  if (input.photos.length < 1 || input.photos.length > 5) throw new StoreError(400, "Upload 1 to 5 vehicle photographs.");
  const sql = await getDb();
  const recent = await sql.one<{ n: number | string }>(
    `SELECT COUNT(*) AS n FROM build_submissions WHERE user_id = ? AND created_at > ?`,
    [userId, new Date(Date.now() - 60 * 60 * 1000).toISOString()],
  );
  if (num(recent?.n) >= 3) throw new StoreError(429, "Please wait before sending another build.");
  const stamped = now();
  const id = await sql.insert(
    `INSERT INTO build_submissions (
        user_id, owner_name, instagram, year, make, model, horsepower, engine_mods, suspension, wheels_tires,
        build_story, future_plans, featured_date, publishing_permission, status, admin_note, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, 'pending', NULL, ?, ?)`,
    [
      userId,
      input.ownerName,
      input.instagram,
      input.year,
      input.make,
      input.model,
      input.horsepower,
      input.engineMods,
      input.suspension,
      input.wheelsTires,
      input.buildStory,
      input.futurePlans,
      stamped,
      stamped,
    ],
  );
  for (const [index, photo] of input.photos.entries()) {
    const imageId = await saveStoredImage("spotlight", userId, photo);
    await sql.insert(`INSERT INTO build_submission_photos (submission_id, image_id, sort_order, created_at) VALUES (?, ?, ?, ?)`, [
      id,
      imageId,
      index,
      stamped,
    ]);
  }
  const saved = await loadSubmission(id);
  if (!saved) throw new StoreError(500, "Could not save that build.");
  return saved;
}

export async function moderateBuildSubmission(
  id: number,
  input: { action: "approve" | "decline" | "unpublish" | "delete"; featuredDate?: string | null; adminNote?: string | null },
) {
  const existing = await loadSubmission(id);
  if (!existing) throw new StoreError(404, "That build could not be found.");
  const sql = await getDb();
  if (input.action === "delete") {
    await sql.run(`DELETE FROM build_submission_photos WHERE submission_id = ?`, [id]);
    await sql.run(`DELETE FROM build_submissions WHERE id = ?`, [id]);
    for (const imageId of existing.photoIds) await deleteStoredImage(imageId);
    return null;
  }
  if (input.action === "approve") {
    if (!existing.publishingPermission) throw new StoreError(400, "This submission does not include publishing permission.");
    const featuredDate = input.featuredDate || existing.featuredDate || now().slice(0, 10);
    await sql.run(`UPDATE build_submissions SET status = 'approved', featured_date = ?, admin_note = ?, updated_at = ? WHERE id = ?`, [
      featuredDate,
      input.adminNote ?? existing.adminNote,
      now(),
      id,
    ]);
  } else if (input.action === "decline") {
    await sql.run(`UPDATE build_submissions SET status = 'declined', admin_note = ?, updated_at = ? WHERE id = ?`, [
      input.adminNote ?? existing.adminNote,
      now(),
      id,
    ]);
  } else {
    await sql.run(`UPDATE build_submissions SET status = 'unpublished', admin_note = ?, updated_at = ? WHERE id = ?`, [
      input.adminNote ?? existing.adminNote,
      now(),
      id,
    ]);
  }
  return loadSubmission(id);
}

function mapMedia(row: {
  id: number | string;
  kind: string;
  title: string;
  caption: string | null;
  image_id: number | string | null;
  video_url: string | null;
  published: number | string;
  created_at: string;
  updated_at: string;
}): MediaItem {
  return {
    id: num(row.id),
    kind: row.kind === "video" ? "video" : "photo",
    title: row.title,
    caption: textOrNull(row.caption),
    imageId: optionalInt(row.image_id),
    videoUrl: textOrNull(row.video_url),
    published: flag(row.published),
    createdAt: asIso(row.created_at) || row.created_at,
    updatedAt: asIso(row.updated_at) || row.updated_at,
  };
}

export async function listPublishedMedia(): Promise<MediaItem[]> {
  const sql = await getDb();
  return (await sql.all<Parameters<typeof mapMedia>[0]>(`SELECT * FROM media_items WHERE published = 1 ORDER BY id DESC`)).map(mapMedia);
}

export async function listAdminMedia(): Promise<MediaItem[]> {
  const sql = await getDb();
  return (await sql.all<Parameters<typeof mapMedia>[0]>(`SELECT * FROM media_items ORDER BY id DESC`)).map(mapMedia);
}

export async function createMediaItem(input: {
  kind: "photo" | "video";
  title: string;
  caption: string | null;
  imageDataUrl?: string | null;
  videoUrl?: string | null;
  published: boolean;
  ownerUserId: number;
}) {
  const sql = await getDb();
  let imageId: number | null = null;
  if (input.kind === "photo") {
    if (!input.imageDataUrl) throw new StoreError(400, "Upload a photo for this media item.");
    imageId = await saveStoredImage("media", input.ownerUserId, input.imageDataUrl);
  }
  const stamped = now();
  const id = await sql.insert(
    `INSERT INTO media_items (kind, title, caption, image_id, video_url, published, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [input.kind, input.title, input.caption, imageId, input.videoUrl ?? null, input.published ? 1 : 0, stamped, stamped],
  );
  const row = await sql.one<Parameters<typeof mapMedia>[0]>(`SELECT * FROM media_items WHERE id = ?`, [id]);
  if (!row) throw new StoreError(500, "Could not save that media item.");
  return mapMedia(row);
}

export async function updateMediaItem(
  id: number,
  input: { title?: string; caption?: string | null; published?: boolean; videoUrl?: string | null },
) {
  const sql = await getDb();
  const existing = await sql.one<Parameters<typeof mapMedia>[0]>(`SELECT * FROM media_items WHERE id = ?`, [id]);
  if (!existing) throw new StoreError(404, "That media item could not be found.");
  await sql.run(`UPDATE media_items SET title = ?, caption = ?, published = ?, video_url = ?, updated_at = ? WHERE id = ?`, [
    input.title ?? existing.title,
    input.caption === undefined ? existing.caption : input.caption,
    input.published == null ? existing.published : input.published ? 1 : 0,
    input.videoUrl === undefined ? existing.video_url : input.videoUrl,
    now(),
    id,
  ]);
  const row = await sql.one<Parameters<typeof mapMedia>[0]>(`SELECT * FROM media_items WHERE id = ?`, [id]);
  if (!row) throw new StoreError(500, "Could not update that media item.");
  return mapMedia(row);
}

export async function deleteMediaItem(id: number) {
  const sql = await getDb();
  const existing = await sql.one<{ id: number | string; image_id: number | string | null }>(`SELECT id, image_id FROM media_items WHERE id = ?`, [id]);
  if (!existing) throw new StoreError(404, "That media item could not be found.");
  await sql.run(`DELETE FROM media_items WHERE id = ?`, [id]);
  if (existing.image_id) await deleteStoredImage(num(existing.image_id));
}

const ANALYTICS_KEYS = {
  gaMeasurementId: "analytics_ga_id",
  gaEnabled: "analytics_ga_enabled",
  metaPixelId: "analytics_meta_id",
  metaEnabled: "analytics_meta_enabled",
} as const;

export async function getAnalyticsSettings(): Promise<AnalyticsSettings> {
  const sql = await getDb();
  const rows = await sql.all<{ key: string; value: string }>(`SELECT key, value FROM site_settings`);
  const map = new Map(rows.map((row) => [row.key, row.value]));
  return {
    gaMeasurementId: map.get(ANALYTICS_KEYS.gaMeasurementId)?.trim() || "",
    gaEnabled: map.get(ANALYTICS_KEYS.gaEnabled) === "1",
    metaPixelId: map.get(ANALYTICS_KEYS.metaPixelId)?.trim() || "",
    metaEnabled: map.get(ANALYTICS_KEYS.metaEnabled) === "1",
  };
}

export async function saveAnalyticsSettings(settings: AnalyticsSettings) {
  const sql = await getDb();
  const entries: Array<[string, string]> = [
    [ANALYTICS_KEYS.gaMeasurementId, settings.gaMeasurementId],
    [ANALYTICS_KEYS.gaEnabled, settings.gaEnabled ? "1" : "0"],
    [ANALYTICS_KEYS.metaPixelId, settings.metaPixelId],
    [ANALYTICS_KEYS.metaEnabled, settings.metaEnabled ? "1" : "0"],
  ];
  for (const [key, value] of entries) {
    await sql.run(
      `INSERT INTO site_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [key, value],
    );
  }
  return getAnalyticsSettings();
}

export async function deleteUserAccount(userId: number, password: string) {
  const sql = await getDb();
  const profile = await getUserProfile(userId);
  if (!profile) throw new StoreError(404, "That account could not be found.");
  const auth = await findAuthUser(profile.email);
  if (!auth || !bcrypt.compareSync(password, auth.password_hash)) {
    throw new StoreError(401, "Password does not match.");
  }
  const vehicles = await listGarageVehicles(userId);
  const submissions = await listUserSpotlights(userId);
  const loungeImages = await sql.all<{ image_id: number | string | null }>(
    `SELECT image_id FROM lounge_posts WHERE user_id = ? AND image_id IS NOT NULL`,
    [userId],
  );
  await withTransaction(async (tx) => {
    await tx.run(`DELETE FROM sessions WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM wishlist_items WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM product_reviews WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM cart_items WHERE cart_id IN (SELECT id FROM carts WHERE user_id = ?)`, [userId]);
    await tx.run(`DELETE FROM carts WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM rsvps WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM event_waitlist WHERE user_id = ?`, [userId]);
    await tx.run(`UPDATE contact_submissions SET user_id = NULL WHERE user_id = ?`, [userId]);
    await tx.run(`UPDATE sponsorship_applications SET user_id = NULL WHERE user_id = ?`, [userId]);
    await tx.run(`UPDATE back_in_stock_requests SET user_id = NULL WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM staff_roles WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM lounge_replies WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM lounge_posts WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM community_comments WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM dm_messages WHERE sender_id = ?`, [userId]);
    await tx.run(`DELETE FROM dm_threads WHERE user_low = ? OR user_high = ?`, [userId, userId]);
    await tx.run(`DELETE FROM dm_blocks WHERE blocker_id = ? OR blocked_id = ?`, [userId, userId]);
    await tx.run(`DELETE FROM community_reports WHERE reporter_id = ?`, [userId]);
    await tx.run(`DELETE FROM nsfw_filter_events WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM admin_totp WHERE user_id = ?`, [userId]);
    await tx.run(`DELETE FROM admin_2fa_challenges WHERE user_id = ?`, [userId]);
    await tx.run(
      `UPDATE orders SET contact_name = 'Deleted member', contact_email = ?, contact_phone = NULL, ship_line1 = 'Removed', ship_city = 'Removed', ship_state = 'NA', ship_zip = '00000' WHERE user_id = ?`,
      [`deleted-${userId}@deleted.invalid`, userId],
    );
    for (const vehicle of vehicles) {
      await tx.run(`DELETE FROM garage_build_logs WHERE vehicle_id = ?`, [vehicle.id]);
      await tx.run(`DELETE FROM garage_vehicle_photos WHERE vehicle_id = ?`, [vehicle.id]);
    }
    await tx.run(`DELETE FROM garage_vehicles WHERE user_id = ?`, [userId]);
    for (const submission of submissions) {
      if (submission.status === "approved") {
        await tx.run(`UPDATE build_submissions SET status = 'unpublished', user_id = NULL, owner_name = 'Deleted member', instagram = NULL, updated_at = ? WHERE id = ?`, [
          now(),
          submission.id,
        ]);
      } else {
        await tx.run(`DELETE FROM build_submission_photos WHERE submission_id = ?`, [submission.id]);
        await tx.run(`DELETE FROM build_submissions WHERE id = ?`, [submission.id]);
      }
    }
    await tx.run(
      `UPDATE users
       SET name = 'Deleted member', email = ?, password_hash = ?, username = NULL, display_name = NULL, bio = NULL, avatar_image_id = NULL,
           instagram = NULL, tiktok = NULL, youtube = NULL, website = NULL, profile_public = 0, event_reminders_opt_out = 1, notify_products = 0,
           accepts_dms = 0, community_muted = 0, affiliation_badge = NULL, deleted_at = ?
       WHERE id = ?`,
      [`deleted-${userId}@deleted.invalid`, bcrypt.hashSync(`deleted-${userId}-${Date.now()}`, 10), now(), userId],
    );
  });
  if (profile.avatarImageId) await deleteStoredImage(profile.avatarImageId);
  for (const row of loungeImages) {
    if (row.image_id) await deleteStoredImage(num(row.image_id));
  }
  for (const vehicle of vehicles) {
    for (const imageId of vehicle.photoIds) await deleteStoredImage(imageId);
  }
  for (const submission of submissions) {
    if (submission.status !== "approved") {
      for (const imageId of submission.photoIds) await deleteStoredImage(imageId);
    }
  }
}
