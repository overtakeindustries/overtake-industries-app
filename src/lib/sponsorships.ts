import type { SponsorshipStatus, SponsorshipTier } from "./types";

export const SPONSORSHIP_TIERS: Array<{ id: SponsorshipTier; label: string; shortLabel: string }> = [
  { id: "ambassador", label: "Brand Ambassador", shortLabel: "Ambassador" },
  { id: "product", label: "Product Sponsorship", shortLabel: "Product" },
  { id: "event", label: "Event / Business Sponsor", shortLabel: "Event" },
];

export const SPONSORSHIP_STATUSES: Array<{ id: SponsorshipStatus; label: string }> = [
  { id: "pending", label: "Pending" },
  { id: "reviewing", label: "Reviewing" },
  { id: "approved", label: "Approved" },
  { id: "declined", label: "Declined" },
];

export function sponsorshipTierLabel(tier: string) {
  return SPONSORSHIP_TIERS.find((entry) => entry.id === tier)?.label ?? tier;
}

export function sponsorshipStatusLabel(status: string) {
  return SPONSORSHIP_STATUSES.find((entry) => entry.id === status)?.label ?? status;
}
