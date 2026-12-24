import { FOUNDER_ESTABLISHED, FOUNDER_TITLE } from "@/lib/founder";

export function FounderProfileTitle() {
  return (
    <p className="founder-profile-title">
      <span className="founder-profile-role">{FOUNDER_TITLE}</span>
      <span className="founder-profile-meta">
        <span className="founder-profile-sep" aria-hidden="true">
          •
        </span>
        <span className="founder-profile-est">{FOUNDER_ESTABLISHED}</span>
      </span>
    </p>
  );
}
