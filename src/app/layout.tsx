import type { Metadata, Viewport } from "next";
import { Assistant } from "next/font/google";
import { AnalyticsScripts } from "@/components/AnalyticsScripts";
import { Shell } from "@/components/Shell";
import { getViewer } from "@/lib/identity";
import { countUnreadMessages } from "@/lib/lounge";
import { DEFAULT_OG_IMAGE, HOME_DESCRIPTION, HOME_TITLE, SITE_NAME, siteUrl } from "@/lib/seo";
import "./globals.css";

const assistant = Assistant({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  display: "swap",
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: HOME_TITLE,
    template: `%s · ${SITE_NAME}`,
  },
  description: HOME_DESCRIPTION,
  applicationName: SITE_NAME,
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/icon-192.png", type: "image/png" },
    ],
    apple: "/brand/icon-192.png",
  },
  openGraph: {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    siteName: SITE_NAME,
    type: "website",
    images: [{ url: DEFAULT_OG_IMAGE, alt: "Black Challenger with the Overtake Industries windshield banner" }],
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
};

export const viewport: Viewport = {
  themeColor: "#090909",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { user, cart } = await getViewer();
  const firstName = user?.name.split(" ")[0] ?? null;
  const unreadCount = user ? await countUnreadMessages(user.id) : 0;
  return (
    <html lang="en">
      <body className={`${assistant.className} overflow-x-hidden bg-ink text-white antialiased`}>
        <AnalyticsScripts />
        <Shell cartCount={cart.count} firstName={firstName} unreadCount={unreadCount}>
          {children}
        </Shell>
      </body>
    </html>
  );
}
