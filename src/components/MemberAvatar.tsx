import { imagePath } from "@/lib/image-path";
import { memberInitials } from "@/lib/founder";

const SIZE_CLASS = {
  sm: "member-avatar-sm",
  md: "member-avatar-md",
  lg: "member-avatar-lg",
} as const;

export function MemberAvatar({
  name,
  imageId,
  founder = false,
  size = "sm",
}: {
  name: string;
  imageId: number | null;
  founder?: boolean;
  size?: keyof typeof SIZE_CLASS;
}) {
  const src = imageId ? imagePath(imageId) : null;
  return (
    <span className={`member-avatar ${SIZE_CLASS[size]}${founder ? " member-avatar-founder" : ""}`} aria-hidden={src ? undefined : true}>
      {src ? <img src={src} alt="" /> : <span>{memberInitials(name)}</span>}
    </span>
  );
}
