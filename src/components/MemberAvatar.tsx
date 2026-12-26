import { imagePath } from "@/lib/image-path";
import { memberAvatarRingClass } from "@/lib/affiliation";
import { memberInitials } from "@/lib/founder";
import type { AffiliationBadge, CommunityRole } from "@/lib/types";

const SIZE_CLASS = {
  sm: "member-avatar-sm",
  md: "member-avatar-md",
  lg: "member-avatar-lg",
} as const;

export function MemberAvatar({
  name,
  imageId,
  founder = false,
  affiliationBadge = null,
  role = null,
  size = "sm",
}: {
  name: string;
  imageId: number | null;
  founder?: boolean;
  affiliationBadge?: AffiliationBadge | string | null;
  role?: CommunityRole | null;
  size?: keyof typeof SIZE_CLASS;
}) {
  const src = imageId ? imagePath(imageId) : null;
  const ring = memberAvatarRingClass({ isFounder: founder, role, affiliationBadge });
  return (
    <span className={`member-avatar ${SIZE_CLASS[size]}${ring ? ` ${ring}` : ""}`} aria-hidden={src ? undefined : true}>
      {src ? <img src={src} alt="" /> : <span>{memberInitials(name)}</span>}
    </span>
  );
}
