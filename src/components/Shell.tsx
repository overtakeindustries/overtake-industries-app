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
  children,
}: {
  cartCount: number;
  firstName: string | null;
  children: React.ReactNode;
}) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-accent focus:px-3 focus:py-2 focus:text-black">
        Skip to content
      </a>
      <Nav cartCount={cartCount} firstName={firstName} />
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
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/shop" className="hover:text-accent">Shop</Link></li>
              <li><Link href="/events" className="hover:text-accent">Events</Link></li>
              <li><Link href="/account" className="hover:text-accent">Your account</Link></li>
              <li>
                <a href="https://overtakeindustries.store" className="hover:text-accent" target="_blank" rel="noreferrer">
                  Live shop
                </a>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/45">Social</p>
            <ul className="mt-3 space-y-2 text-sm">
              {socials.map(([label, href]) => (
                <li key={label}>
                  <a href={href} className="hover:text-accent" target="_blank" rel="noreferrer">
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
          <p className="mt-2 flex items-center justify-center gap-5 text-white/70">
            <Link href="/privacy" className="inline-flex min-h-10 items-center hover:text-accent">Privacy</Link>
            <Link href="/terms" className="inline-flex min-h-10 items-center hover:text-accent">Terms</Link>
          </p>
        </div>
      </footer>
    </>
  );
}
