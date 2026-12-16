import type { Metadata, Viewport } from "next";
import { Assistant } from "next/font/google";
import { Shell } from "@/components/Shell";
import { getViewer } from "@/lib/identity";
import "./globals.css";

const assistant = Assistant({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  display: "swap",
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: "Overtake Industries",
    template: "%s · Overtake Industries",
  },
  description: "Streetwear and events from Overtake Industries. Automotive lifestyle from Victorville, California.",
  applicationName: "Overtake Industries",
  icons: {
    icon: "/brand/icon-192.png",
    apple: "/brand/icon-192.png",
  },
  openGraph: {
    title: "Overtake Industries",
    description: "Streetwear & gear for the bold. Built for the car scene.",
    images: ["/brand/hero.jpg"],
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
  return (
    <html lang="en">
      <body className={`${assistant.className} bg-ink text-white antialiased`}>
        <Shell cartCount={cart.count} firstName={firstName}>
          {children}
        </Shell>
      </body>
    </html>
  );
}
