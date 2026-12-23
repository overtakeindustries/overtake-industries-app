"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { money } from "@/lib/format";
import type { ShopImage, ShopProductDetail, ShopVariant } from "@/lib/types";

function optionValue(variant: ShopVariant, name: string) {
  return variant.selectedOptions.find((option) => option.name === name)?.value ?? "";
}

function matches(variant: ShopVariant, selected: Record<string, string>) {
  return variant.selectedOptions.every((option) => !selected[option.name] || selected[option.name] === option.value);
}

export function AddToCart({
  product,
  onVariantImage,
}: {
  product: ShopProductDetail;
  onVariantImage?: (image: ShopImage | null) => void;
}) {
  const router = useRouter();
  const initial = product.variants.find((variant) => variant.availableForSale) ?? product.variants[0];
  const [selected, setSelected] = useState<Record<string, string>>(() => {
    const next: Record<string, string> = {};
    for (const option of initial?.selectedOptions ?? []) next[option.name] = option.value;
    return next;
  });
  const [qty, setQty] = useState(1);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const [email, setEmail] = useState("");
  const [notifyMessage, setNotifyMessage] = useState("");

  const variant = useMemo(() => {
    return product.variants.find((entry) => matches(entry, selected) && entry.selectedOptions.every((option) => selected[option.name] === option.value)) ?? product.variants.find((entry) => matches(entry, selected));
  }, [product.variants, selected]);

  useEffect(() => {
    onVariantImage?.(variant?.image ?? null);
  }, [onVariantImage, variant]);

  function choose(name: string, value: string) {
    setAdded(false);
    setNotifyMessage("");
    setSelected((current) => {
      const next = { ...current, [name]: value };
      const exact = product.variants.find((entry) => entry.selectedOptions.every((option) => next[option.name] === option.value));
      if (exact) return next;
      const fallback = product.variants.find((entry) => optionValue(entry, name) === value);
      if (!fallback) return next;
      const resolved: Record<string, string> = {};
      for (const option of fallback.selectedOptions) resolved[option.name] = option.value;
      return resolved;
    });
  }

  async function add() {
    if (!variant?.availableForSale) return;
    setPending(true);
    setError("");
    setAdded(false);
    try {
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ merchandiseId: variant.id, qty }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not add that to the bag.");
        return;
      }
      setAdded(true);
      router.refresh();
    } catch {
      setError("Could not add that to the bag. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  async function notify() {
    if (!variant) return;
    setPending(true);
    setError("");
    setNotifyMessage("");
    try {
      const response = await fetch("/api/back-in-stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: product.slug,
          productId: product.id,
          variantId: variant.id,
          variantTitle: variant.title,
          email,
        }),
      });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        setError(data.error || "Could not save that request.");
        return;
      }
      setNotifyMessage(data.message || "We’ll email you if this style is available again.");
    } catch {
      setError("Could not save that request. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  const soldOut = !variant?.availableForSale;

  return (
    <div className="mt-6">
      {variant ? (
        <p className="text-2xl font-extrabold">
          {money(variant.priceCents, variant.currencyCode)}
          {variant.compareAtPriceCents ? (
            <span className="ml-2 text-base font-semibold text-white/40 line-through">{money(variant.compareAtPriceCents, variant.currencyCode)}</span>
          ) : null}
        </p>
      ) : null}
      <p className={`mt-2 text-xs font-extrabold uppercase tracking-[0.14em] ${soldOut ? "text-white/50" : "text-accent-bright"}`}>
        {soldOut ? "Sold out" : "In stock"}
      </p>
      {product.options.map((option) => (
        <fieldset key={option.name} className="mt-5">
          <legend className="field-label">
            {option.name}
            {selected[option.name] ? ` · ${selected[option.name]}` : ""}
          </legend>
          <div className="flex flex-wrap gap-2">
            {option.values.map((value) => {
              const possible = product.variants.some((entry) => optionValue(entry, option.name) === value && matches(entry, { ...selected, [option.name]: value }));
              return (
                <button
                  key={value}
                  type="button"
                  className="pill"
                  aria-pressed={selected[option.name] === value}
                  disabled={!possible}
                  onClick={() => choose(option.name, value)}
                >
                  {value}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      {soldOut ? (
        <form
          className="mt-5 border border-white/10 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            notify();
          }}
        >
          <p className="text-sm font-bold">Notify me when available</p>
          <p className="mt-1 text-sm text-white/60">Leave an email and OTI can follow up if this style returns.</p>
          <label className="mt-3 block">
            <span className="field-label">Email</span>
            <input className="field" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <button type="submit" className="btn btn-primary btn-full mt-4" disabled={pending || !variant}>
            {pending ? "Saving…" : "Notify me when available"}
          </button>
        </form>
      ) : (
        <>
          <div className="mt-5 flex items-center gap-3">
            <span className="field-label mb-0">Qty</span>
            <div className="flex items-center border border-white/20">
              <button type="button" className="h-11 w-11 text-lg" onClick={() => setQty((value) => Math.max(1, value - 1))} aria-label="Decrease quantity">
                −
              </button>
              <span className="w-8 text-center text-sm font-bold" aria-live="polite">
                {qty}
              </span>
              <button type="button" className="h-11 w-11 text-lg" onClick={() => setQty((value) => Math.min(10, value + 1))} aria-label="Increase quantity">
                +
              </button>
            </div>
          </div>
          <button type="button" className="btn btn-primary btn-full mt-5" disabled={!variant || pending} onClick={add}>
            {pending ? "Adding…" : variant ? `Add to bag · ${money(variant.priceCents * qty, variant.currencyCode)}` : "Unavailable"}
          </button>
        </>
      )}
      {added ? (
        <p className="mt-3 text-sm" role="status">
          In your bag. <Link href="/cart" className="font-bold text-accent-bright">View bag</Link>
        </p>
      ) : null}
      {notifyMessage ? <p className="mt-3 text-sm text-white/75" role="status">{notifyMessage}</p> : null}
      {error ? <p className="mt-3 text-sm text-danger" role="alert">{error}</p> : null}
    </div>
  );
}
