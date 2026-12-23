"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { money } from "@/lib/format";
import { shopProductPath } from "@/lib/shopify-handles";
import type { ShopCartLine } from "@/lib/types";

export function CartEditor({
  items,
  subtotalCents,
  currencyCode,
  checkoutUrl,
}: {
  items: ShopCartLine[];
  subtotalCents: number;
  currencyCode: string;
  checkoutUrl: string | null;
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function change(lineId: string, qty: number) {
    setPendingId(lineId);
    setError("");
    try {
      const response = await fetch(qty < 1 ? `/api/cart?lineId=${encodeURIComponent(lineId)}` : "/api/cart", {
        method: qty < 1 ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: qty < 1 ? undefined : JSON.stringify({ lineId, qty }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not update the bag.");
        return;
      }
      router.refresh();
    } catch {
      setError("Could not update the bag.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_0.8fr]">
      <ul className="divide-y divide-white/10 border-y border-white/10">
        {items.map((item) => (
          <li key={item.lineId} className="flex gap-3 py-4">
            <Link href={shopProductPath(item.slug)} className="h-28 w-24 shrink-0 border border-white/10 bg-[#2a2a2a]">
              <img src={item.image} alt="" className="h-full w-full object-contain" />
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={shopProductPath(item.slug)} className="font-bold leading-snug">
                {item.name}
              </Link>
              <p className="mt-1 text-sm text-white/60">{item.variantTitle || "One style"}</p>
              <p className="mt-1 text-sm">{money(item.priceCents, item.currencyCode)}</p>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex items-center border border-white/20">
                  <button type="button" className="h-10 w-10" aria-label={`Decrease ${item.name}`} disabled={pendingId === item.lineId} onClick={() => change(item.lineId, item.qty - 1)}>
                    −
                  </button>
                  <span className="w-6 text-center text-sm font-bold">{item.qty}</span>
                  <button type="button" className="h-10 w-10" aria-label={`Increase ${item.name}`} disabled={pendingId === item.lineId || item.qty >= 10} onClick={() => change(item.lineId, item.qty + 1)}>
                    +
                  </button>
                </div>
                <button type="button" className="text-sm font-bold text-white/70 underline" disabled={pendingId === item.lineId} onClick={() => change(item.lineId, 0)}>
                  Remove
                </button>
              </div>
            </div>
            <p className="text-sm font-bold">{money(item.lineTotalCents, item.currencyCode)}</p>
          </li>
        ))}
      </ul>
      <aside className="h-fit border border-white/10 bg-[#121212] p-4">
        <h2 className="text-lg font-extrabold">Summary</h2>
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-white/65">Merchandise</span>
          <span className="font-bold">{money(subtotalCents, currencyCode)}</span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-white/55">Shipping and tax are calculated at checkout.</p>
        {error ? <p className="mt-3 text-sm text-danger" role="alert">{error}</p> : null}
        {checkoutUrl ? (
          <a href={checkoutUrl} className="btn btn-primary btn-full mt-5">
            Proceed to checkout
          </a>
        ) : (
          <Link href="/checkout" className="btn btn-primary btn-full mt-5">
            Proceed to checkout
          </Link>
        )}
      </aside>
    </div>
  );
}
