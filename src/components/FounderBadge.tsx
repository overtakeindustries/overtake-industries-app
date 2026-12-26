"use client";

import { useId } from "react";
import { founderBadgePresentation, type FounderBadgeSize } from "@/lib/founder";

export function FounderBadge({ size = "compact" }: { size?: FounderBadgeSize }) {
  const presentation = founderBadgePresentation(size);
  const gradientId = useId().replace(/:/g, "");
  const medallion = size === "regular" ? 22 : 16;
  const wingsHeight = size === "regular" ? 14 : 12;

  return (
    <span className={presentation.className} title={presentation.title} aria-label={presentation.ariaLabel}>
      <svg className="founder-badge-medallion" width={medallion} height={medallion} viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF1B8" />
            <stop offset="52%" stopColor="#F0C95A" />
            <stop offset="100%" stopColor="#B68D24" />
          </linearGradient>
        </defs>
        <circle cx="16" cy="16" r="15.25" fill={`url(#${gradientId})`} />
        <circle cx="16" cy="16" r="11.4" fill="#0B0C10" />
        <text
          x="16"
          y="16.6"
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#FFF1B8"
          fontSize="8.2"
          fontWeight="800"
          letterSpacing="0.06em"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
        >
          OTI
        </text>
      </svg>
      <img
        className="oti-badge-wings"
        src="/brand/oti-founder-wings-gold.png"
        alt=""
        height={wingsHeight}
        width={Math.round(wingsHeight * (882 / 322))}
      />
      <span>{presentation.label}</span>
    </span>
  );
}
