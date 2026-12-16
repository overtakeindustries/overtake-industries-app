import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/LogoutButton";
import { DEMO_EMAIL } from "@/lib/demo";
import { listOrders, listUserRsvps } from "@/lib/db";
import { eventParts, money, orderDate, paymentLabel } from "@/lib/format";
import { getViewer } from "@/lib/identity";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage() {
  const { user } = await getViewer();
  if (!user) redirect("/login?next=/account");
  const orders = listOrders(user.id);
  const rsvps = listUserRsvps(user.id);

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Account</p>
      <h1 className="text-4xl font-extrabold">{user.name}</h1>
      <p className="mt-1 text-sm text-white/60">{user.email}</p>
      {user.email === DEMO_EMAIL ? (
        <p className="mt-3 max-w-xl text-sm text-white/70">You’re on the sample shopper account. It exists so the app can be tried without a real signup.</p>
      ) : null}

      <section className="mt-10">
        <h2 className="text-2xl font-extrabold">Saved RSVPs</h2>
        {rsvps.length === 0 ? (
          <p className="mt-3 text-sm text-white/65">You haven’t saved an event yet. Sample listings are on the events page.</p>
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
                  <span className="sample-badge">{rsvp.status === "going" ? "Going" : "Interested"}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-extrabold">Orders</h2>
        {orders.length === 0 ? (
          <p className="mt-3 text-sm text-white/65">No orders yet. When you check out, they’ll show up here. Nothing is charged in this version.</p>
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
