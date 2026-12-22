import type { Metadata } from "next";
import Link from "next/link";
import { CheckoutForm } from "@/components/CheckoutForm";
import { OrderRequestNote } from "@/components/OrderRequestNote";
import { money, variantLabel } from "@/lib/format";
import { getViewer } from "@/lib/identity";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Order request",
  description: "Save an Overtake Industries order request. This checkout does not charge a card.",
  path: "/checkout",
});

export default async function CheckoutPage() {
  const { user, cart } = await getViewer();
  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Checkout</p>
      <h1 className="text-4xl font-extrabold">Request order</h1>
      <div className="mt-4 max-w-2xl">
        <OrderRequestNote compact />
      </div>
      {cart.items.length === 0 ? (
        <div className="mt-8 max-w-md">
          <p>Nothing in the bag to request.</p>
          <Link href="/shop" className="btn btn-primary mt-5">Shop OTI gear</Link>
        </div>
      ) : !user ? (
        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <div className="border border-white/10 p-5">
            <h2 className="text-xl font-extrabold">Log in to save this request</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/70">
              An account keeps this order request in your history. Your bag stays saved and moves over when you log in or sign up.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/login?next=/checkout" className="btn btn-primary">Log in</Link>
              <Link href="/signup?next=/checkout" className="btn btn-ghost">Sign up</Link>
            </div>
          </div>
          <ul className="space-y-3 border border-white/10 p-5">
            {cart.items.map((item) => (
              <li key={item.itemId} className="flex justify-between gap-3 text-sm">
                <span>
                  {item.name}
                  <span className="block text-white/50">{variantLabel(item)} · Qty {item.qty}</span>
                </span>
                <span className="font-bold">{money(item.priceCents * item.qty)}</span>
              </li>
            ))}
            <li className="flex justify-between border-t border-white/10 pt-3 font-extrabold">
              <span>Merchandise</span>
              <span>{money(cart.subtotalCents)}</span>
            </li>
          </ul>
        </div>
      ) : (
        <div className="mt-8">
          <CheckoutForm items={cart.items} defaultName={user.name} defaultEmail={user.email} />
        </div>
      )}
    </div>
  );
}
