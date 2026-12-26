import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountHub } from "@/components/AccountHub";
import { MemberEmblem } from "@/components/MemberEmblem";
import { getAdminAccess } from "@/lib/admin";
import { listWishlist } from "@/lib/commerce";
import { getUserProfile, listGarageVehicles } from "@/lib/community";
import { listOrders, listUserRsvps } from "@/lib/db";
import { getViewer } from "@/lib/identity";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Your account",
  description: "Manage your Overtake Industries profile, My Garage, saved merchandise, RSVPs, and privacy.",
  path: "/account",
});

export default async function AccountPage() {
  const { user } = await getViewer();
  if (!user) redirect("/login?next=/account");
  const [profile, vehicles, orders, rsvps, saved, access] = await Promise.all([
    getUserProfile(user.id),
    listGarageVehicles(user.id),
    listOrders(user.id),
    listUserRsvps(user.id),
    listWishlist(user.id),
    getAdminAccess(),
  ]);
  if (!profile) redirect("/login?next=/account");

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Account</p>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-4xl font-extrabold">{profile.displayName}</h1>
        <MemberEmblem isFounder={profile.isFounder} affiliationBadge={profile.affiliationBadge} size="regular" />
      </div>
      <p className="mt-1 text-sm text-white/60">{user.email}</p>
      <AccountHub
        profile={profile}
        vehicles={vehicles}
        saved={saved}
        rsvps={rsvps}
        orders={orders}
        staff={access.status === "ok"}
        isOwner={access.role === "owner"}
      />
    </div>
  );
}
