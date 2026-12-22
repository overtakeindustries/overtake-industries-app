import type { Metadata } from "next";

export const SITE_NAME = "Overtake Industries";
export const HOME_TITLE = "Overtake Industries | Automotive Lifestyle, Streetwear & Events";
export const HOME_DESCRIPTION =
  "Automotive culture, exclusive experiences, and signature streetwear from Overtake Industries in Victorville, California.";
export const DEFAULT_OG_IMAGE = "/brand/hero.jpg";

export function siteUrl() {
  const fromEnv = process.env.APP_BASE_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  return "http://localhost:3000";
}

export function pageMetadata({
  title,
  description,
  path,
  image = DEFAULT_OG_IMAGE,
  absoluteTitle = false,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  absoluteTitle?: boolean;
}): Metadata {
  const url = `${siteUrl()}${path === "/" ? "" : path}`;
  const ogTitle = absoluteTitle ? title : `${title} · ${SITE_NAME}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: ogTitle,
      description,
      url,
      siteName: SITE_NAME,
      type: "website",
      images: [{ url: image, alt: SITE_NAME }],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
      images: [image],
    },
  };
}
