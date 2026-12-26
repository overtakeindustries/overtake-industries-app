"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconBag, IconFlag, IconHome, IconShop, IconUser } from "./icons";

type NavProps = {
  cartCount: number;
  firstName: string | null;
  unreadCount: number;
};

const links = [
  { href: "/shop", label: "Shop" },
  { href: "/events", label: "Events" },
  { href: "/community", label: "Community" },
  { href: "/sponsorships", label: "Sponsorships" },
  { href: "/#about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function Nav({ cartCount, firstName, unreadCount }: NavProps) {
  const path = usePathname();
  return (
    <>
    <div className="sticky top-0 z-40 border-b border-white/10 bg-ink/90 backdrop-blur-md">
      <div className="h-0.5 bg-accent" />
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="flex items-center gap-2.5">
          <img src="/brand/mark.png" alt="Overtake Industries" className="h-8 w-8 invert" />
          <span className="leading-none">
            <span className="block text-[15px] font-extrabold tracking-[0.18em]">OVERTAKE</span>
            <span className="mt-0.5 block text-[10px] font-bold tracking-[0.28em] text-white/55">INDUSTRIES</span>
          </span>
        </Link>
        <div className="flex items-center gap-5">
          <nav className="hidden items-center gap-5 md:flex" aria-label="Primary">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm font-bold uppercase tracking-[0.14em] ${
                  link.href.startsWith("/#") ? "text-white/80" : path.startsWith(link.href) ? "text-accent-bright" : "text-white/80"
                }`}
                aria-current={!link.href.startsWith("/#") && path.startsWith(link.href) ? "page" : undefined}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <Link href="/cart" className="relative" aria-label={cartCount > 0 ? `Bag, ${cartCount} items` : "Bag"}>
            <IconBag className="h-6 w-6" />
            {cartCount > 0 ? (
              <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center bg-accent px-1 text-[10px] font-extrabold text-white">
                {cartCount > 9 ? "9+" : cartCount}
              </span>
            ) : null}
          </Link>
          <Link href="/community" className="text-sm font-bold uppercase tracking-[0.12em] text-white/80 md:hidden">
            Community
          </Link>
          {firstName ? (
            <Link href="/messages" className="relative text-sm font-bold uppercase tracking-[0.12em] text-white/80 md:hidden">
              Inbox
              {unreadCount > 0 ? (
                <span className="absolute -right-3 -top-2 flex h-4 min-w-4 items-center justify-center bg-accent px-1 text-[10px] font-extrabold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </Link>
          ) : null}
          {firstName ? (
            <Link href="/messages" className="relative hidden text-sm font-bold md:inline">
              Messages
              {unreadCount > 0 ? (
                <span className="absolute -right-3 -top-2 flex h-4 min-w-4 items-center justify-center bg-accent px-1 text-[10px] font-extrabold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </Link>
          ) : null}
          <Link href={firstName ? "/account" : "/login"} className="hidden text-sm font-bold md:inline">
            {firstName ?? "Log in"}
          </Link>
        </div>
      </div>
    </div>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink/95 backdrop-blur-md md:hidden" aria-label="Mobile" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <ul className="grid grid-cols-5">
          <Tab href="/" label="Home" active={path === "/"} icon={<IconHome className="h-5 w-5" />} />
          <Tab href="/shop" label="Shop" active={path.startsWith("/shop")} icon={<IconShop className="h-5 w-5" />} />
          <Tab href="/events" label="Events" active={path.startsWith("/events")} icon={<IconFlag className="h-5 w-5" />} />
          <Tab href="/cart" label="Bag" active={path.startsWith("/cart") || path.startsWith("/checkout")} icon={<IconBag className="h-5 w-5" />} count={cartCount} />
          <Tab
            href={firstName ? "/account" : "/login"}
            label={firstName ? "You" : "Log in"}
            active={path.startsWith("/account") || path.startsWith("/login") || path.startsWith("/signup") || path.startsWith("/orders") || path.startsWith("/messages")}
            icon={<IconUser className="h-5 w-5" />}
            count={firstName ? unreadCount : 0}
          />
        </ul>
      </nav>
    </>
  );
}

function Tab({
  href,
  label,
  active,
  icon,
  count,
}: {
  href: string;
  label: string;
  active: boolean;
  icon: ReactNode;
  count?: number;
}) {
  return (
    <li>
      <Link href={href} className={`relative flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold uppercase tracking-[0.08em] ${active ? "text-accent-bright" : "text-white/60"}`} aria-current={active ? "page" : undefined}>
        {icon}
        {label}
        {count && count > 0 ? (
          <span className="absolute right-4 top-1 flex h-4 min-w-4 items-center justify-center bg-accent px-1 text-[9px] font-extrabold text-white">
            {count > 9 ? "9+" : count}
          </span>
        ) : null}
      </Link>
    </li>
  );
}
