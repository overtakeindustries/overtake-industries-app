import type { Metadata } from "next";
import Link from "next/link";
import { listOrders } from "@/lib/db";
import { money, orderDate, paymentLabel } from "@/lib/format";
import { getViewer } from "@/lib/identity";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Order Tracking",
  description: "View Overtake Industries order requests saved in this app and find tracking guidance for live shop orders.",
  path: "/order-tracking",
});

export default async function OrderTrackingPage() {
  const { user } = await getViewer();
  const orders = user ? await listOrders(user.id) : [];

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Orders</p>
      <h1 className="mt-2 text-4xl font-extrabold">Order Tracking</h1>
      <p className="mt-3 text-sm leading-relaxed text-white/75">
        This page shows order requests saved in the OTI app. Live paid purchases happen on overtakeindustries.store. Tracking for those orders comes from the confirmation or shipping email, not from a made-up status in this app.
      </p>

      <section className="mt-8">
        <h2 className="text-2xl font-extrabold">App order requests</h2>
        {!user ? (
          <p className="mt-3 text-sm text-white/70">
            <Link href="/login?next=/order-tracking" className="font-bold text-white underline">
              Log in
            </Link>{" "}
            to see order requests saved on your account.
          </p>
        ) : orders.length === 0 ? (
          <p className="mt-3 text-sm text-white/70">No order requests on this account yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
            {orders.map((order) => (
              <li key={order.publicId} className="flex items-center justify-between gap-3 py-4">
                <div>
                  <Link href={`/orders/${order.publicId}`} className="font-bold">
                    {order.publicId}
                  </Link>
                  <p className="text-sm text-white/60">
                    {orderDate(order.createdAt)} · {order.itemCount} {order.itemCount === 1 ? "item" : "items"} · {paymentLabel(order.paymentStatus)}
                  </p>
                </div>
                <span className="font-bold">{money(order.subtotalCents)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10 border border-white/10 bg-[#121212] p-4">
        <h2 className="text-2xl font-extrabold">Shopify / live shop orders</h2>
        <p className="mt-3 text-sm leading-relaxed text-white/75">
          If you bought from overtakeindustries.store, open the order confirmation email and use the order number or tracking link in that message. This app does not invent carrier scans or delivery dates.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-white/75">
          Need help finding an order?{" "}
          <Link href="/contact" className="font-bold text-white underline">
            Contact Us
          </Link>{" "}
          with the email used at checkout and the order reference.
        </p>
      </section>
    </div>
  );
}
