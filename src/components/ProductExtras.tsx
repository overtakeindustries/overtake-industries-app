"use client";

import { useState } from "react";
import Link from "next/link";

export function ProductExtras({ sizeValues }: { sizeValues: string[] }) {
  const [open, setOpen] = useState<"size" | "ship" | null>(null);

  return (
    <div className="mt-8 divide-y divide-white/10 border-y border-white/10">
      <div>
        <button
          type="button"
          className="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left"
          aria-expanded={open === "size"}
          onClick={() => setOpen(open === "size" ? null : "size")}
        >
          <span className="font-extrabold">Size guide</span>
          <span className="text-accent-bright">{open === "size" ? "–" : "+"}</span>
        </button>
        {open === "size" ? (
          <div className="pb-4 text-sm leading-relaxed text-white/75">
            {sizeValues.length > 0 ? (
              <p>
                Available sizes for this listing: <span className="font-bold text-white">{sizeValues.join(", ")}</span>.
              </p>
            ) : (
              <p>This listing does not publish a separate size option.</p>
            )}
            <p className="mt-2">
              Fit, measurements, and wash notes come from the supplier description on this page. OTI does not add extra size charts that the listing does not include.
            </p>
          </div>
        ) : null}
      </div>
      <div>
        <button
          type="button"
          className="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left"
          aria-expanded={open === "ship"}
          onClick={() => setOpen(open === "ship" ? null : "ship")}
        >
          <span className="font-extrabold">Shipping & returns</span>
          <span className="text-accent-bright">{open === "ship" ? "–" : "+"}</span>
        </button>
        {open === "ship" ? (
          <div className="space-y-2 pb-4 text-sm leading-relaxed text-white/75">
            <p>Shipping cost and delivery timing are calculated at Shopify checkout for your address.</p>
            <p>
              Read the{" "}
              <Link href="/shipping" className="font-bold text-accent-bright">
                Shipping Policy
              </Link>{" "}
              and{" "}
              <Link href="/returns" className="font-bold text-accent-bright">
                Return & Refund Policy
              </Link>
              .
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
