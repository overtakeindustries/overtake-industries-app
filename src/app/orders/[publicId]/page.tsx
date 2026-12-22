import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LiveShopLink } from "@/components/LiveShopLink";
import { money, orderDate, paymentLabel } from "@/lib/format";
import { getOrderForUser } from "@/lib/db";
import { getViewer } from "@/lib/identity";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ publicId: string }> }): Promise<Metadata> {
  const { publicId } = await params;
  return pageMetadata({
    title: `Order ${publicId}`,
    description: "Overtake Industries order request details.",
    path: `/orders/${publicId}`,
  });
}

export default async function OrderPage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  if (!/^OTI-[A-Z2-9]+$/.test(publicId)) redirect("/account");
  const { user } = await getViewer();
  if (!user) redirect(`/login?next=/orders/${publicId}`);
  const order = await getOrderForUser(user.id, publicId);
  if (!order) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <h1 className="text-3xl font-extrabold">Order not on this account</h1>
        <p className="mt-3 text-sm text-white/70">If you just placed it, open the account you used at checkout.</p>
        <Link href="/account" className="btn btn-primary mt-6">Your account</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-accent-bright">Order request saved</p>
      <h1 className="mt-2 text-4xl font-extrabold">{order.publicId}</h1>
      <p className="mt-2 text-sm text-white/65">{orderDate(order.createdAt)} · {paymentLabel(order.paymentStatus)}</p>
      <div className="mt-6 border border-accent/40 bg-accent/10 p-4 text-sm leading-relaxed">
        <p>{order.paymentNote}</p>
        <p className="mt-2">
          This request does not ship merch. To buy now, use the <LiveShopLink />.
        </p>
      </div>
      <ul className="mt-6 divide-y divide-white/10 border-y border-white/10">
        {order.items.map((item, index) => (
          <li key={`${item.productName}-${item.variantLabel}-${index}`} className="flex gap-3 py-4">
            {item.image ? (
              <img src={item.image} alt={item.productName} className="h-20 w-16 border border-white/10 bg-[#2a2a2a] object-contain" />
            ) : null}
            <div className="flex-1">
              <p className="font-bold">{item.productName}</p>
              <p className="text-sm text-white/60">{item.variantLabel}</p>
              <p className="text-sm text-white/60">Qty {item.qty}</p>
            </div>
            <p className="font-bold">{money(item.unitPriceCents * item.qty)}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-right text-lg font-extrabold">{money(order.subtotalCents)}</p>
      <div className="mt-6 text-sm text-white/75">
        <p className="font-extrabold text-white">Ships to</p>
        <p className="mt-1">{order.contactName}</p>
        <p>{order.shipLine1}</p>
        <p>{order.shipCity}, {order.shipState} {order.shipZip}</p>
        <p className="mt-2">{order.contactEmail}</p>
      </div>
      <Link href="/account" className="btn btn-ghost mt-8">Order history</Link>
    </div>
  );
}
