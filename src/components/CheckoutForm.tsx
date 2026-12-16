"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { money, variantLabel } from "@/lib/format";
import type { CartLine } from "@/lib/types";

export function CheckoutForm({
  items,
  defaultName,
  defaultEmail,
}: {
  items: CartLine[];
  defaultName: string;
  defaultEmail: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const subtotal = items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          line1: form.get("line1"),
          city: form.get("city"),
          state: form.get("state"),
          zip: form.get("zip"),
        }),
      });
      const data = (await response.json()) as { error?: string; publicId?: string; redirectUrl?: string | null };
      if (!response.ok || !data.publicId) {
        setError(data.error || "Could not place the order.");
        return;
      }
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
        return;
      }
      router.push(`/orders/${data.publicId}`);
      router.refresh();
    } catch {
      setError("Could not place the order. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="space-y-4">
        <h2 className="text-lg font-extrabold">Ship to</h2>
        <label className="block">
          <span className="field-label">Name</span>
          <input className="field" name="name" autoComplete="name" required defaultValue={defaultName} />
        </label>
        <label className="block">
          <span className="field-label">Email</span>
          <input className="field" name="email" type="email" autoComplete="email" required defaultValue={defaultEmail} />
        </label>
        <label className="block">
          <span className="field-label">Phone · optional</span>
          <input className="field" name="phone" type="tel" autoComplete="tel" />
        </label>
        <label className="block">
          <span className="field-label">Street</span>
          <input className="field" name="line1" autoComplete="address-line1" required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="field-label">City</span>
            <input className="field" name="city" autoComplete="address-level2" required />
          </label>
          <label className="block">
            <span className="field-label">State</span>
            <input className="field" name="state" autoComplete="address-level1" defaultValue="CA" maxLength={2} required />
          </label>
        </div>
        <label className="block">
          <span className="field-label">ZIP</span>
          <input className="field" name="zip" autoComplete="postal-code" inputMode="numeric" required />
        </label>
      </div>
      <aside className="h-fit border border-white/10 bg-[#121212] p-4">
        <h2 className="text-lg font-extrabold">Order summary</h2>
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.itemId} className="flex justify-between gap-3 text-sm">
              <span>
                {item.name}
                <span className="block text-white/50">{variantLabel(item)} · Qty {item.qty}</span>
              </span>
              <span className="font-bold">{money(item.priceCents * item.qty)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
          <span>Merchandise</span>
          <span className="text-lg font-extrabold">{money(subtotal)}</span>
        </div>
        <div className="mt-4 border border-accent/40 bg-accent/10 p-3 text-sm leading-relaxed">
          <p className="font-extrabold uppercase tracking-[0.12em] text-accent">Payment not connected</p>
          <p className="mt-1 text-white/80">
            Placing this order saves it to your account. No card is charged. Stripe or Shopify can be plugged in later without changing this screen.
          </p>
        </div>
        {error ? <p className="mt-3 text-sm text-accent" role="alert">{error}</p> : null}
        <button className="btn btn-primary btn-full mt-4" type="submit" disabled={pending}>
          {pending ? "Saving order…" : "Place order"}
        </button>
      </aside>
    </form>
  );
}
