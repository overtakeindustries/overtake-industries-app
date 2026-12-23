import "server-only";

import { asNumber } from "./sql";
import { StoreError, getDb } from "./db";
import { galleryImageOk } from "./images";
import { imagePath } from "./image-path";

export { imagePath };

export type StoredImageKind = "avatar" | "garage" | "spotlight" | "media" | "lounge";

function now() {
  return new Date().toISOString();
}

function num(value: unknown, fallback = 0) {
  return asNumber(value, fallback);
}

function decodeDataUrl(value: string) {
  const match = value.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  try {
    return { mime: match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase(), data: match[2].replace(/\s+/g, "") };
  } catch {
    return null;
  }
}

export async function saveStoredImage(kind: StoredImageKind, ownerUserId: number | null, dataUrl: string) {
  if (!galleryImageOk(dataUrl)) throw new StoreError(400, "Upload a real JPEG, PNG, WebP, or GIF photo under about 1 MB.");
  const decoded = decodeDataUrl(dataUrl);
  if (!decoded) throw new StoreError(400, "Upload a real JPEG, PNG, WebP, or GIF photo under about 1 MB.");
  const sql = await getDb();
  return sql.insert(`INSERT INTO stored_images (kind, owner_user_id, mime, data, created_at) VALUES (?, ?, ?, ?, ?)`, [
    kind,
    ownerUserId,
    decoded.mime,
    decoded.data,
    now(),
  ]);
}

export async function getStoredImage(id: number) {
  const sql = await getDb();
  const row = await sql.one<{
    id: number | string;
    kind: string;
    owner_user_id: number | string | null;
    mime: string;
    data: string;
  }>(`SELECT id, kind, owner_user_id, mime, data FROM stored_images WHERE id = ?`, [id]);
  if (!row) return null;
  return {
    id: num(row.id),
    kind: row.kind as StoredImageKind,
    ownerUserId: row.owner_user_id == null ? null : num(row.owner_user_id),
    mime: row.mime,
    data: row.data,
  };
}

export async function deleteStoredImage(id: number) {
  const sql = await getDb();
  await sql.run(`DELETE FROM stored_images WHERE id = ?`, [id]);
}

export async function canViewStoredImage(
  image: { id: number; kind: StoredImageKind; ownerUserId: number | null },
  viewer: { userId: number | null; staff: boolean },
) {
  if (viewer.staff) return true;
  if (viewer.userId && image.ownerUserId === viewer.userId) return true;
  const sql = await getDb();
  if (image.kind === "avatar") {
    const owner = await sql.one<{ profile_public: number | string | null; deleted_at: string | null }>(
      `SELECT profile_public, deleted_at FROM users WHERE avatar_image_id = ?`,
      [image.id],
    );
    return Boolean(owner && !owner.deleted_at && num(owner.profile_public) === 1);
  }
  if (image.kind === "garage") {
    const row = await sql.one<{ profile_public: number | string | null; deleted_at: string | null }>(
      `SELECT u.profile_public, u.deleted_at
       FROM garage_vehicle_photos p
       JOIN garage_vehicles v ON v.id = p.vehicle_id
       JOIN users u ON u.id = v.user_id
       WHERE p.image_id = ?`,
      [image.id],
    );
    return Boolean(row && !row.deleted_at && num(row.profile_public) === 1);
  }
  if (image.kind === "spotlight") {
    const row = await sql.one<{ status: string }>(
      `SELECT s.status
       FROM build_submission_photos p
       JOIN build_submissions s ON s.id = p.submission_id
       WHERE p.image_id = ?`,
      [image.id],
    );
    return row?.status === "approved";
  }
  if (image.kind === "media") {
    const row = await sql.one<{ published: number | string }>(`SELECT published FROM media_items WHERE image_id = ?`, [image.id]);
    return Boolean(row && num(row.published) === 1);
  }
  if (image.kind === "lounge") {
    const row = await sql.one<{ deleted_at: string | null }>(
      `SELECT deleted_at FROM lounge_posts WHERE image_id = ?`,
      [image.id],
    );
    return Boolean(row && !row.deleted_at);
  }
  return false;
}
