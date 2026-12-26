import { isAdminEmail } from "./admin-emails";
import type { CommunityAuthor, CommunityRole, StaffRole } from "./types";

export const FOUNDER_BADGE_LABEL = "FOUNDER";
export const FOUNDER_ARIA_LABEL = "Founder & CEO of Overtake Industries";
export const FOUNDER_TITLE = "Founder & CEO, Overtake Industries";
export const FOUNDER_ESTABLISHED = "Est. May 1, 2025";
export const FOUNDER_LOCATION = "Victorville, CA · High Desert";

export type FounderBadgeSize = "regular" | "compact";

export function isFounderStaffRole(role: StaffRole | CommunityRole | string | null | undefined) {
  return role === "owner";
}

/** Server-side Founder eligibility. Owner email or the owner staff role only. */
export function isFounderRecord(input: { email?: string | null; staffRole?: string | null; role?: string | null }) {
  if (isFounderStaffRole(input.staffRole) || isFounderStaffRole(input.role)) return true;
  return isAdminEmail(input.email);
}

export function isFounderAuthor(author: Pick<CommunityAuthor, "isFounder" | "role"> | null | undefined) {
  if (!author) return false;
  return Boolean(author.isFounder) || isFounderStaffRole(author.role);
}

export function founderTreatment(input: { isFounder?: boolean | null; role?: string | null }) {
  const isFounder = Boolean(input.isFounder) || isFounderStaffRole(input.role);
  return {
    isFounder,
    showBadge: isFounder,
    goldAvatarRing: isFounder,
    showProfileTitle: isFounder,
    ariaLabel: FOUNDER_ARIA_LABEL,
    title: FOUNDER_TITLE,
    established: FOUNDER_ESTABLISHED,
  };
}

export function founderBadgePresentation(size: FounderBadgeSize = "compact") {
  return {
    size,
    label: FOUNDER_BADGE_LABEL,
    ariaLabel: FOUNDER_ARIA_LABEL,
    title: FOUNDER_ARIA_LABEL,
    className: size === "regular" ? "founder-badge founder-badge-regular" : "founder-badge founder-badge-compact",
  };
}

export function memberInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "OTI";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

const PROFILE_SPOOF_KEYS = [
  "isFounder",
  "is_founder",
  "founder",
  "role",
  "staffRole",
  "staff_role",
  "owner",
  "affiliationBadge",
  "affiliation_badge",
  "otiBadge",
  "oti_badge",
] as const;

export function profilePayloadHasFounderSpoof(body: unknown) {
  if (!body || typeof body !== "object") return false;
  const record = body as Record<string, unknown>;
  return PROFILE_SPOOF_KEYS.some((key) => key in record);
}
