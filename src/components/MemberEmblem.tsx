import { AffiliationBadge } from "./AffiliationBadge";
import { FounderBadge } from "./FounderBadge";
import { normalizeAffiliationBadge } from "@/lib/affiliation";
import type { AffiliationBadge as AffiliationBadgeKey, CommunityRole } from "@/lib/types";

export function MemberEmblem({
  isFounder,
  role,
  affiliationBadge,
  size = "compact",
}: {
  isFounder?: boolean | null;
  role?: CommunityRole | null;
  affiliationBadge?: AffiliationBadgeKey | string | null;
  size?: "regular" | "compact";
}) {
  if (isFounder || role === "owner") return <FounderBadge size={size} />;
  const badge = normalizeAffiliationBadge(affiliationBadge);
  if (badge) return <AffiliationBadge badge={badge} size={size} />;
  if (!role) return null;
  const label = role === "admin" ? "Admin" : "Staff";
  return <span className="featured-badge">{label}</span>;
}
