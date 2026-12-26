import Link from "next/link";
import { Nav } from "./Nav";

const socials = [
  ["Instagram", "https://www.instagram.com/overtake__industries/"],
  ["YouTube", "https://www.youtube.com/@overtakeindustries"],
  ["TikTok", "https://www.tiktok.com/@overtake_industries"],
  ["X", "https://x.com/oti_2k20"],
];

export function Shell({
  cartCount,
  firstName,
  unreadCount = 0,
  children,
}: {
  cartCount: number;
  firstName: string | null;
  unreadCount?: number;
  children: React.ReactNode;
}) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-accent focus:px-3 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <Nav cartCount={cartCount} firstName={firstName} unreadCount={unreadCount} />
      <main id="main" className="min-h-[70vh]">
        {children}
      </main>
      <footer className="safe-bottom border-t border-white/10">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-3">
          <div>
            <img src="/brand/logo-white.png" alt="Overtake Industries" className="h-24 w-auto" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/65">
              Automotive lifestyle and entertainment. Founded May 1, 2025 in Victorville, California. Gregory Winston, founder and CEO.
            </p>
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/45">Find OTI</p>
            <ul className="mt-3 space-y-1 text-sm">
              <li><Link href="/shop" className="inline-flex min-h-10 items-center hover:text-accent-bright">Shop</Link></li>
              <li><Link href="/events" className="inline-flex min-h-10 items-center hover:text-accent-bright">Events</Link></li>
              <li><Link href="/community" className="inline-flex min-h-10 items-center hover:text-accent-bright">Community</Link></li>
              <li><Link href="/sponsorships" className="inline-flex min-h-10 items-center hover:text-accent-bright">Sponsorships</Link></li>
              <li><Link href="/spotlight" className="inline-flex min-h-10 items-center hover:text-accent-bright">Build Spotlight</Link></li>
              <li><Link href="/#about" className="inline-flex min-h-10 items-center hover:text-accent-bright">About</Link></li>
              <li><Link href="/contact" className="inline-flex min-h-10 items-center hover:text-accent-bright">Contact</Link></li>
              <li><Link href="/faq" className="inline-flex min-h-10 items-center hover:text-accent-bright">FAQ</Link></li>
              <li><Link href="/order-tracking" className="inline-flex min-h-10 items-center hover:text-accent-bright">Order tracking</Link></li>
              <li><Link href="/#notify" className="inline-flex min-h-10 items-center hover:text-accent-bright">Event notifications</Link></li>
              <li><Link href="/account" className="inline-flex min-h-10 items-center hover:text-accent-bright">Your account</Link></li>
              <li><Link href="/messages" className="inline-flex min-h-10 items-center hover:text-accent-bright">Direct Messages</Link></li>
              <li><Link href="/cart" className="inline-flex min-h-10 items-center hover:text-accent-bright">Bag</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/45">Social</p>
            <ul className="mt-3 space-y-2 text-sm">
              {socials.map(([label, href]) => (
                <li key={label}>
                  <a href={href} className="hover:text-accent-bright" target="_blank" rel="noreferrer">
                    {label}
                    {label === "Instagram" ? " · @overtake__industries" : ""}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 px-5 py-4 text-center text-xs text-white/45">
          <p>© {new Date().getFullYear()} Overtake Industries LLC. Victorville, California.</p>
          <p className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-white/70">
            <Link href="/privacy" className="inline-flex min-h-10 items-center hover:text-accent-bright">Privacy</Link>
            <Link href="/terms" className="inline-flex min-h-10 items-center hover:text-accent-bright">Terms</Link>
            <Link href="/shipping" className="inline-flex min-h-10 items-center hover:text-accent-bright">Shipping</Link>
            <Link href="/returns" className="inline-flex min-h-10 items-center hover:text-accent-bright">Returns</Link>
            <Link href="/event-terms" className="inline-flex min-h-10 items-center hover:text-accent-bright">Event terms</Link>
            <Link href="/community-guidelines" className="inline-flex min-h-10 items-center hover:text-accent-bright">Community</Link>
            <Link href="/media-release" className="inline-flex min-h-10 items-center hover:text-accent-bright">Media release</Link>
            <Link href="/contact" className="inline-flex min-h-10 items-center hover:text-accent-bright">Contact</Link>
          </p>
        </div>
      </footer>
    </>
  );
}
