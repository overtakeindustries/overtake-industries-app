import type { AffiliationBadge, CommunityRole } from "./types";

export const AFFILIATION_BADGES = ["angel", "ambassador", "sponsored", "partner", "media", "crew", "staff"] as const;

export type AffiliationBadgeSize = "regular" | "compact";

export type AffiliationRing = "silver" | "royal";

export type AffiliationPresentation = {
  key: AffiliationBadge;
  label: string;
  adminLabel: string;
  title: string;
  ariaLabel: string;
  ring: AffiliationRing;
  wingsSrc: string | null;
  className: string;
};

const PRESENTATION: Record<AffiliationBadge, Omit<AffiliationPresentation, "className">> = {
  angel: {
    key: "angel",
    label: "ANGEL",
    adminLabel: "OTI Angel",
    title: "Official OTI Angel",
    ariaLabel: "Official OTI Angel",
    ring: "silver",
    wingsSrc: "/brand/oti-angel-wings-silver.png",
  },
  ambassador: {
    key: "ambassador",
    label: "AMBASSADOR",
    adminLabel: "Ambassador",
    title: "Official OTI Community Ambassador",
    ariaLabel: "Official OTI Community Ambassador",
    ring: "royal",
    wingsSrc: null,
  },
  sponsored: {
    key: "sponsored",
    label: "SPONSORED",
    adminLabel: "Sponsored",
    title: "Official OTI Sponsored Build",
    ariaLabel: "Official OTI Sponsored Build",
    ring: "royal",
    wingsSrc: null,
  },
  partner: {
    key: "partner",
    label: "PARTNER",
    adminLabel: "Official Partner",
    title: "Official OTI Partner",
    ariaLabel: "Official OTI Partner",
    ring: "silver",
    wingsSrc: null,
  },
  media: {
    key: "media",
    label: "MEDIA",
    adminLabel: "OTI Media",
    title: "Official OTI Media Team",
    ariaLabel: "Official OTI Media Team",
    ring: "royal",
    wingsSrc: null,
  },
  crew: {
    key: "crew",
    label: "CREW",
    adminLabel: "OTI Car Crew",
    title: "Official OTI Car Crew",
    ariaLabel: "Official OTI Car Crew",
    ring: "royal",
    wingsSrc: null,
  },
  staff: {
    key: "staff",
    label: "STAFF",
    adminLabel: "OTI Staff",
    title: "Official OTI Event Staff",
    ariaLabel: "Official OTI Event Staff",
    ring: "royal",
    wingsSrc: null,
  },
};

export const AFFILIATION_ADMIN_OPTIONS: Array<{ id: AffiliationBadge | ""; label: string }> = [
  { id: "", label: "None" },
  { id: "angel", label: "OTI Angel" },
  { id: "ambassador", label: "Ambassador" },
  { id: "sponsored", label: "Sponsored" },
  { id: "partner", label: "Official Partner" },
  { id: "media", label: "OTI Media" },
  { id: "crew", label: "OTI Car Crew" },
  { id: "staff", label: "OTI Staff" },
];

export function isAffiliationBadge(value: unknown): value is AffiliationBadge {
  return typeof value === "string" && (AFFILIATION_BADGES as readonly string[]).includes(value);
}

/** Accepts null/empty to clear. Never accepts founder or unknown keys. */
export function parseAffiliationBadge(value: unknown): { ok: true; badge: AffiliationBadge | null } | { ok: false; error: string } {
  if (value == null) return { ok: true, badge: null };
  if (typeof value !== "string") return { ok: false, error: "Choose a valid OTI affiliation badge." };
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed === "none" || trimmed === "null") return { ok: true, badge: null };
  if (trimmed === "founder") return { ok: false, error: "Founder cannot be assigned as an affiliation badge." };
  if (!isAffiliationBadge(trimmed)) return { ok: false, error: "Choose a valid OTI affiliation badge." };
  return { ok: true, badge: trimmed };
}

export function normalizeAffiliationBadge(value: unknown): AffiliationBadge | null {
  const parsed = parseAffiliationBadge(value);
  return parsed.ok ? parsed.badge : null;
}

export function affiliationPresentation(badge: AffiliationBadge, size: AffiliationBadgeSize = "compact"): AffiliationPresentation {
  const base = PRESENTATION[badge];
  return {
    ...base,
    className:
      size === "regular"
        ? `oti-badge oti-badge-regular oti-badge-${badge}`
        : `oti-badge oti-badge-compact oti-badge-${badge}`,
  };
}

export function defaultAffiliationForSponsorshipTier(tier: string): AffiliationBadge {
  if (tier === "product") return "sponsored";
  if (tier === "event") return "partner";
  return "ambassador";
}

export function memberAvatarRingClass(input: {
  isFounder?: boolean | null;
  role?: CommunityRole | string | null;
  affiliationBadge?: AffiliationBadge | string | null;
}) {
  if (input.isFounder || input.role === "owner") return "member-avatar-founder";
  const badge = normalizeAffiliationBadge(input.affiliationBadge);
  if (!badge) return "";
  return affiliationPresentation(badge).ring === "silver" ? "member-avatar-affiliate-silver" : "member-avatar-affiliate";
}

const PROFILE_AFFILIATION_KEYS = [
  "affiliationBadge",
  "affiliation_badge",
  "otiBadge",
  "oti_badge",
  "affiliation",
] as const;

export function profilePayloadHasAffiliationSpoof(body: unknown) {
  if (!body || typeof body !== "object") return false;
  const record = body as Record<string, unknown>;
  return PROFILE_AFFILIATION_KEYS.some((key) => key in record);
}
