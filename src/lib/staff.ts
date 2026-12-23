import "server-only";

import { asNumber, isUniqueViolation } from "./sql";
import { StoreError, getDb } from "./db";
import { adminEmails, isAdminEmail } from "./admin-emails";
import { permissionsFor, roleHasPermission } from "./staff-permissions";
import type { FeatureFlag, StaffAccount, StaffRole } from "./types";

export { permissionsFor, roleHasPermission };

function now() {
  return new Date().toISOString();
}

function num(value: unknown, fallback = 0) {
  return asNumber(value, fallback);
}

export async function getStaffRole(user: { id: number; email: string } | null): Promise<StaffRole | null> {
  if (!user) return null;
  if (isAdminEmail(user.email)) return "owner";
  const sql = await getDb();
  const row = await sql.one<{ role: string }>(`SELECT role FROM staff_roles WHERE user_id = ?`, [user.id]);
  if (row?.role === "owner" || row?.role === "admin" || row?.role === "editor") return row.role;
  return null;
}

export async function listStaffAccounts(): Promise<StaffAccount[]> {
  const sql = await getDb();
  const owners = adminEmails();
  const rows = await sql.all<{
    id: number | string;
    name: string;
    email: string;
    created_at: string;
    role: string | null;
    staff_created_at: string | null;
  }>(
    `SELECT u.id, u.name, u.email, u.created_at, s.role, s.created_at AS staff_created_at
     FROM users u
     LEFT JOIN staff_roles s ON s.user_id = u.id
     WHERE u.deleted_at IS NULL
     ORDER BY u.id ASC`,
  );
  const staff: StaffAccount[] = [];
  for (const row of rows) {
    const email = row.email.trim().toLowerCase();
    const role: StaffRole | null = owners.includes(email)
      ? "owner"
      : row.role === "owner" || row.role === "admin" || row.role === "editor"
        ? row.role
        : null;
    if (!role) continue;
    staff.push({
      userId: num(row.id),
      name: row.name,
      email: row.email,
      role,
      createdAt: row.staff_created_at || row.created_at,
    });
  }
  return staff;
}

export async function assignStaffRole(input: { email: string; role: StaffRole; actorId: number }) {
  const email = input.email.trim().toLowerCase();
  if (input.role === "owner" && !isAdminEmail(email)) {
    throw new StoreError(400, "Owner access stays with the configured owner emails.");
  }
  const sql = await getDb();
  const user = await sql.one<{ id: number | string; email: string; deleted_at: string | null }>(
    `SELECT id, email, deleted_at FROM users WHERE email = ?`,
    [email],
  );
  if (!user || user.deleted_at) throw new StoreError(404, "That account could not be found. They need to sign up first.");
  if (isAdminEmail(user.email) && input.role !== "owner") {
    throw new StoreError(400, "The owner email cannot be demoted from this screen.");
  }
  try {
    await sql.run(
      `INSERT INTO staff_roles (user_id, role, created_at, created_by) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET role = excluded.role, created_at = excluded.created_at, created_by = excluded.created_by`,
      [num(user.id), input.role, now(), input.actorId],
    );
  } catch (error) {
    if (isUniqueViolation(error)) throw new StoreError(409, "That staff role is already saved.");
    throw error;
  }
  return listStaffAccounts();
}

export async function removeStaffRole(userId: number) {
  const sql = await getDb();
  const user = await sql.one<{ id: number | string; email: string }>(`SELECT id, email FROM users WHERE id = ?`, [userId]);
  if (!user) throw new StoreError(404, "That staff account could not be found.");
  if (isAdminEmail(user.email)) throw new StoreError(400, "The owner email cannot be removed from staff.");
  await sql.run(`DELETE FROM staff_roles WHERE user_id = ?`, [userId]);
  return listStaffAccounts();
}

export async function listFeatureFlags(): Promise<FeatureFlag[]> {
  const sql = await getDb();
  const rows = await sql.all<{ key: string; label: string; enabled: number | string }>(
    `SELECT key, label, enabled FROM feature_flags ORDER BY label ASC`,
  );
  return rows.map((row) => ({ key: row.key, label: row.label, enabled: num(row.enabled) === 1 }));
}

export async function setFeatureFlag(key: string, enabled: boolean) {
  const sql = await getDb();
  const existing = await sql.one<{ key: string }>(`SELECT key FROM feature_flags WHERE key = ?`, [key]);
  if (!existing) throw new StoreError(404, "That feature flag could not be found.");
  await sql.run(`UPDATE feature_flags SET enabled = ? WHERE key = ?`, [enabled ? 1 : 0, key]);
  return listFeatureFlags();
}

export async function enabledFeatureFlags() {
  return (await listFeatureFlags()).filter((flag) => flag.enabled);
}
