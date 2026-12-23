import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/LogoutButton";
import { isAdminEmail } from "@/lib/admin";
import { listWishlist } from "@/lib/commerce";
import { listOrders, listUserRsvps } from "@/lib/db";
import { shopProductPath } from "@/lib/shopify-handles";
import { eventParts, money, orderDate, paymentLabel } from "@/lib/format";
import { getViewer } from "@/lib/identity";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Your account",
  description: "Manage your Overtake Industries account, saved RSVPs, and order requests.",
  path: "/account",
});

export default async function AccountPage() {
  const { user } = await getViewer();
  if (!user) redirect("/login?next=/account");
  const [orders, rsvps, saved] = await Promise.all([listOrders(user.id), listUserRsvps(user.id), listWishlist(user.id)]);
  const admin = isAdminEmail(user.email);

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Account</p>
      <h1 className="text-4xl font-extrabold">{user.name}</h1>
      <p className="mt-1 text-sm text-white/60">{user.email}</p>
      {admin ? (
        <p className="mt-3">
          <Link href="/admin" className="text-sm font-bold text-white/70 underline decoration-white/30 underline-offset-4">
            Admin
          </Link>
        </p>
      ) : null}

      <section className="mt-10">
        <h2 className="text-2xl font-extrabold">Saved RSVPs</h2>
        {rsvps.length === 0 ? (
          <p className="mt-3 text-sm text-white/65">
            You haven’t saved an event yet. Open the events page to RSVP when an official meet is published.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
            {rsvps.map((rsvp) => {
              const when = eventParts(rsvp.event.startsAt);
              return (
                <li key={rsvp.event.id} className="flex items-center justify-between gap-3 py-4">
                  <div>
                    <Link href={`/events/${rsvp.event.slug}`} className="font-bold">{rsvp.event.title}</Link>
                    <p className="text-sm text-white/60">{when.full}</p>
                  </div>
                  <span className="border border-white/20 px-2 py-1 text-xs font-extrabold uppercase tracking-[0.12em]">{rsvp.status === "going" ? "Going" : "Interested"}</span>
                  {rsvp.status === "going" && rsvp.checkinToken ? (
                    <Link href={`/events/${rsvp.event.slug}`} className="text-xs font-bold text-accent-bright">
                      View pass
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-extrabold">Saved merchandise</h2>
        {saved.length === 0 ? (
          <p className="mt-3 text-sm text-white/65">Nothing saved yet. Tap the heart on a product to keep it here.</p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
            {saved.map((item) => (
              <li key={item.id} className="flex items-center gap-3 py-4">
                <Link href={shopProductPath(item.productHandle)} className="h-16 w-16 shrink-0 border border-white/10 bg-[#2a2a2a]">
                  <img src={item.image} alt="" className="h-full w-full object-contain" />
                </Link>
                <Link href={shopProductPath(item.productHandle)} className="font-bold">
                  {item.productName}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-extrabold">Orders</h2>
        {orders.length === 0 ? (
          <p className="mt-3 text-sm text-white/65">Paid orders are confirmed by Shopify email after checkout. Older order requests saved in this app still appear here.</p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
            {orders.map((order) => (
              <li key={order.publicId} className="flex items-center justify-between gap-3 py-4">
                <div>
                  <Link href={`/orders/${order.publicId}`} className="font-bold">{order.publicId}</Link>
                  <p className="text-sm text-white/60">{orderDate(order.createdAt)} · {order.itemCount} {order.itemCount === 1 ? "item" : "items"} · {paymentLabel(order.paymentStatus)}</p>
                </div>
                <span className="font-bold">{money(order.subtotalCents)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-10">
        <LogoutButton />
      </div>
    </div>
  );
}
