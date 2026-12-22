import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import { AdminEvents } from "@/components/AdminEvents";
import { AdminReminders } from "@/components/AdminReminders";
import { AdminSubscribers } from "@/components/AdminSubscribers";
import { getAdminAccess } from "@/lib/admin";
import { listAdminEvents, listEventNotificationSubscribers } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Events manager",
  description: "Admin tools for Overtake Industries events, reminders, and notification subscribers.",
  path: "/admin",
});

export default async function AdminPage() {
  const access = await getAdminAccess();
  if (access.status === "anonymous") redirect("/login?next=/admin");
  if (access.status === "forbidden") forbidden();

  const [events, subscribers] = await Promise.all([listAdminEvents(), listEventNotificationSubscribers()]);
  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Admin</p>
      <h1 className="text-4xl font-extrabold">Events manager</h1>
      <p className="mt-2 text-sm leading-relaxed text-white/65">
        Create, edit, or delete meets from your phone. Open Attendees on an event to see who RSVP&apos;d, including name, email, status, and time.
        Sample listings stay in this admin area and never appear on public pages.
      </p>
      <AdminReminders />
      <AdminSubscribers initialSubscribers={subscribers} />
      <AdminEvents initialEvents={events} />
    </div>
  );
}
