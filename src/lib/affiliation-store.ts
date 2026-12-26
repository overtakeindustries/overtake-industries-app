import "server-only";

import { asNumber } from "./sql";
import { StoreError, getDb } from "./db";
import { isFounderRecord } from "./founder";
import { parseAffiliationBadge } from "./affiliation";
import { getStaffRole } from "./staff";
import type { AffiliationBadge, MatchedSponsorshipMember } from "./types";

function num(value: unknown, fallback = 0) {
  return asNumber(value, fallback);
}

function textOrNull(value: unknown) {
  const text = String(value ?? "").trim();
  return text || null;
}

type MemberLookupRow = {
  id: number | string;
  name: string;
  email: string;
  username: string | null;
  display_name: string | null;
  affiliation_badge: string | null;
  deleted_at: string | null;
};

async function staffRoleFor(userId: number, email: string) {
  return getStaffRole({ id: userId, email });
}

export async function setAffiliationBadge(userId: number, rawBadge: unknown) {
  const parsed = parseAffiliationBadge(rawBadge);
  if (!parsed.ok) throw new StoreError(400, parsed.error);
  const sql = await getDb();
  const row = await sql.one<MemberLookupRow>(
    `SELECT id, name, email, username, display_name, affiliation_badge, deleted_at FROM users WHERE id = ?`,
    [userId],
  );
  if (!row || row.deleted_at) throw new StoreError(404, "That account could not be found.");
  const staffRole = await staffRoleFor(num(row.id), row.email);
  if (isFounderRecord({ email: row.email, staffRole })) {
    throw new StoreError(400, "The Founder badge stays locked to the owner account.");
  }
  await sql.run(`UPDATE users SET affiliation_badge = ? WHERE id = ?`, [parsed.badge, userId]);
  return {
    id: num(row.id),
    affiliationBadge: parsed.badge,
  };
}

function mapMatchedMember(row: MemberLookupRow, staffRole: string | null): MatchedSponsorshipMember {
  const parsed = parseAffiliationBadge(row.affiliation_badge);
  return {
    id: num(row.id),
    email: row.email,
    username: textOrNull(row.username),
    displayName: textOrNull(row.display_name) || row.name,
    isFounder: isFounderRecord({ email: row.email, staffRole }),
    affiliationBadge: parsed.ok ? parsed.badge : null,
  };
}

export async function findMemberForSponsorship(input: {
  userId?: number | null;
  email?: string | null;
  handles?: Array<string | null | undefined>;
}): Promise<MatchedSponsorshipMember | null> {
  const sql = await getDb();
  if (input.userId && input.userId > 0) {
    const row = await sql.one<MemberLookupRow>(
      `SELECT id, name, email, username, display_name, affiliation_badge, deleted_at FROM users WHERE id = ?`,
      [input.userId],
    );
    if (row && !row.deleted_at) {
      return mapMatchedMember(row, await staffRoleFor(num(row.id), row.email));
    }
  }
  const email = input.email?.trim().toLowerCase() || "";
  if (email) {
    const row = await sql.one<MemberLookupRow>(
      `SELECT id, name, email, username, display_name, affiliation_badge, deleted_at FROM users WHERE LOWER(email) = ? AND deleted_at IS NULL`,
      [email],
    );
    if (row) return mapMatchedMember(row, await staffRoleFor(num(row.id), row.email));
  }
  const handles = [...new Set((input.handles ?? []).map((handle) => String(handle ?? "").trim().replace(/^@/, "").toLowerCase()).filter(Boolean))];
  for (const handle of handles) {
    const row = await sql.one<MemberLookupRow>(
      `SELECT id, name, email, username, display_name, affiliation_badge, deleted_at
       FROM users
       WHERE deleted_at IS NULL AND (
         LOWER(username) = ? OR LOWER(instagram) = ? OR LOWER(tiktok) = ? OR LOWER(youtube) = ?
       )
       LIMIT 1`,
      [handle, handle, handle, handle],
    );
    if (row) return mapMatchedMember(row, await staffRoleFor(num(row.id), row.email));
  }
  return null;
}

export async function affiliationBadgeForUser(userId: number): Promise<AffiliationBadge | null> {
  const sql = await getDb();
  const row = await sql.one<{ affiliation_badge: string | null }>(`SELECT affiliation_badge FROM users WHERE id = ?`, [userId]);
  const parsed = parseAffiliationBadge(row?.affiliation_badge ?? null);
  return parsed.ok ? parsed.badge : null;
}
