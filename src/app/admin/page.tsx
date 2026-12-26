import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import { AdminDashboard } from "@/components/AdminDashboard";
import { getAdminAccess } from "@/lib/admin";
import { listAdminEvents, listEventNotificationSubscribers } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Owner dashboard",
  description: "Admin tools for Overtake Industries events, inquiries, subscribers, community, and site content.",
  path: "/admin",
});

export default async function AdminPage() {
  const access = await getAdminAccess();
  if (access.status === "anonymous") redirect("/login?next=/admin");
  if (access.status === "forbidden" || !access.role) forbidden();

  const [events, subscribers] = await Promise.all([listAdminEvents(), listEventNotificationSubscribers()]);
  return (
    <div className="mx-auto max-w-5xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Admin</p>
      <h1 className="text-4xl font-extrabold">Owner dashboard</h1>
      <p className="mt-2 text-sm leading-relaxed text-white/65">
        Events manager for meets, RSVPs, waitlists, check-in, vendors, galleries, Build Spotlight, sponsorship applications, and media. Sample listings stay in this admin area and never appear on public pages.
      </p>
      <AdminDashboard initialEvents={events} initialSubscribers={subscribers} role={access.role} />
    </div>
  );
}
