"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { money } from "@/lib/format";
import type { ProductVariant } from "@/lib/types";

function unique(values: string[]) {
  return [...new Set(values)];
}

export function AddToCart({ variants }: { variants: ProductVariant[] }) {
  const router = useRouter();
  const colors = useMemo(() => unique(variants.map((variant) => variant.color).filter((color): color is string => Boolean(color))), [variants]);
  const [color, setColor] = useState<string | null>(colors[0] ?? null);
  const sizesFor = (nextColor: string | null) => {
    const pool = variants.filter((variant) => (nextColor ? variant.color === nextColor : true));
    return unique(pool.map((variant) => variant.size).filter((size): size is string => Boolean(size)));
  };
  const sizes = sizesFor(color);
  const [size, setSize] = useState<string | null>(sizes[0] ?? null);
  const [qty, setQty] = useState(1);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const [notice, setNotice] = useState("");

  const selected =
    variants.find((variant) => (color ? variant.color === color : !variant.color) && (size ? variant.size === size : !variant.size)) ??
    variants.find((variant) => (!color || variant.color === color) && (!size || variant.size === size));

  const sizeName = variants.find((variant) => variant.sizeName)?.sizeName ?? "Size";

  function chooseColor(next: string) {
    setColor(next);
    setAdded(false);
    const nextSizes = sizesFor(next);
    if (!size || !nextSizes.includes(size)) setSize(nextSizes[0] ?? null);
  }

  async function add() {
    if (!selected) return;
    setPending(true);
    setError("");
    setNotice("");
    setAdded(false);
    try {
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: selected.id, qty }),
      });
      const data = (await response.json()) as { error?: string; notice?: string };
      if (!response.ok) {
        setError(data.error || "Could not add that to the bag.");
        return;
      }
      setAdded(true);
      if (data.notice) setNotice(data.notice);
      router.refresh();
    } catch {
      setError("Could not add that to the bag. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-6">
      {selected ? <p className="text-2xl font-extrabold">{money(selected.priceCents)}</p> : null}
      {colors.length > 0 ? (
        <fieldset className="mt-5">
          <legend className="field-label">Color{color ? ` · ${color}` : ""}</legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((option) => (
              <button key={option} type="button" className="pill" aria-pressed={option === color} onClick={() => chooseColor(option)}>
                {option}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-white/50">Photo shows one colorway from the live shop.</p>
        </fieldset>
      ) : null}
      {sizes.length > 0 ? (
        <fieldset className="mt-5">
          <legend className="field-label">{sizeName}{size ? ` · ${size}` : ""}</legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((option) => (
              <button
                key={option}
                type="button"
                className="pill"
                aria-pressed={option === size}
                onClick={() => {
                  setSize(option);
                  setAdded(false);
                }}
              >
                {option}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}
      <div className="mt-5 flex items-center gap-3">
        <span className="field-label mb-0">Qty</span>
        <div className="flex items-center border border-white/20">
          <button type="button" className="h-11 w-11 text-lg" onClick={() => setQty((value) => Math.max(1, value - 1))} aria-label="Decrease quantity">
            −
          </button>
          <span className="w-8 text-center text-sm font-bold" aria-live="polite">{qty}</span>
          <button type="button" className="h-11 w-11 text-lg" onClick={() => setQty((value) => Math.min(10, value + 1))} aria-label="Increase quantity">
            +
          </button>
        </div>
      </div>
      <button type="button" className="btn btn-primary btn-full mt-5" disabled={!selected || pending} onClick={add}>
        {pending ? "Adding…" : selected ? `Add to bag · ${money(selected.priceCents * qty)}` : "Unavailable"}
      </button>
      {added ? (
        <p className="mt-3 text-sm" role="status">
          In your bag. <Link href="/cart" className="font-bold text-accent-bright">View bag</Link>
        </p>
      ) : null}
      {notice ? <p className="mt-2 text-sm text-white/70">{notice}</p> : null}
      {error ? <p className="mt-3 text-sm text-danger" role="alert">{error}</p> : null}
    </div>
  );
}
