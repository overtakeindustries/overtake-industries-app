import type { MetadataRoute } from "next";
import { listEvents } from "@/lib/db";
import { listShopProducts } from "@/lib/catalog";
import { shopProductUrl } from "@/lib/shopify-handles";
import { siteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [products, events] = await Promise.all([listShopProducts(), listEvents()]);
  const now = new Date();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/shop`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/events`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/community`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/sponsorships`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/spotlight`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/shipping`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/returns`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/faq`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/order-tracking`, lastModified: now, changeFrequency: "monthly", priority: 0.3 },
    { url: `${base}/event-terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/community-guidelines`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/media-release`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    ...products.map((product) => ({
      url: shopProductUrl(base, product.slug),
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...events.map((event) => ({
      url: `${base}/events/${event.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
