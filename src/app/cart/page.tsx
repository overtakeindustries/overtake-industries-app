import type { Metadata } from "next";
import Link from "next/link";
import { CartEditor } from "@/components/CartEditor";
import { getViewer } from "@/lib/identity";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Bag",
  description: "Review the Overtake Industries merch saved in your bag.",
  path: "/cart",
});

export default async function CartPage() {
  const { cart } = await getViewer();
  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Your bag</p>
      <h1 className="text-4xl font-extrabold">Bag</h1>
      {cart.items.length === 0 ? (
        <div className="mt-8 max-w-md border border-white/10 p-6">
          <p className="text-lg font-bold">Your bag is empty.</p>
          <p className="mt-2 text-sm text-white/65">
            {cart.configured ? "The grid is waiting. Hot drops are on the shop." : "Checkout connects when the shop catalog is configured."}
          </p>
          <Link href="/shop" className="btn btn-primary mt-5">
            Shop OTI gear
          </Link>
        </div>
      ) : (
        <div className="mt-6">
          <CartEditor items={cart.items} subtotalCents={cart.subtotalCents} currencyCode={cart.currencyCode} checkoutUrl={cart.checkoutUrl} />
        </div>
      )}
    </div>
  );
}
