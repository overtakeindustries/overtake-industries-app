"use client";

import { useMemo, useState } from "react";
import { AdminBackInStock } from "./AdminBackInStock";
import { AdminCheckin } from "./AdminCheckin";
import { AdminCustomers } from "./AdminCustomers";
import { AdminEvents } from "./AdminEvents";
import { AdminInquiries } from "./AdminInquiries";
import { AdminMedia } from "./AdminMedia";
import { AdminModeration } from "./AdminModeration";
import { AdminOverview } from "./AdminOverview";
import { AdminReminders } from "./AdminReminders";
import { AdminReviews } from "./AdminReviews";
import { AdminSecurity } from "./AdminSecurity";
import { AdminSettings } from "./AdminSettings";
import { AdminSiteContent } from "./AdminSiteContent";
import { AdminSpotlight } from "./AdminSpotlight";
import { AdminSponsorships } from "./AdminSponsorships";
import { AdminStaff } from "./AdminStaff";
import { AdminSubscribers } from "./AdminSubscribers";
import { permissionsFor } from "@/lib/staff-permissions";
import type { AdminEvent, EventNotificationSubscriber, StaffPermission, StaffRole } from "@/lib/types";

const TABS: Array<{ id: string; label: string; permission: StaffPermission }> = [
  { id: "overview", label: "Overview", permission: "dashboard" },
  { id: "events", label: "Events", permission: "events" },
  { id: "content", label: "Site Content", permission: "content" },
  { id: "spotlight", label: "Spotlight", permission: "spotlight" },
  { id: "moderation", label: "Moderation", permission: "moderation" },
  { id: "media", label: "Media", permission: "media" },
  { id: "inquiries", label: "Inquiries", permission: "inquiries" },
  { id: "sponsorships", label: "Sponsorships", permission: "inquiries" },
  { id: "subscribers", label: "Subscribers", permission: "subscribers" },
  { id: "customers", label: "Customers", permission: "customers" },
  { id: "reviews", label: "Reviews", permission: "reviews" },
  { id: "restock", label: "Restock", permission: "restock" },
  { id: "staff", label: "Staff", permission: "staff" },
  { id: "settings", label: "Settings", permission: "settings" },
  { id: "security", label: "Security", permission: "security" },
];

export function AdminDashboard({
  initialEvents,
  initialSubscribers,
  role,
}: {
  initialEvents: AdminEvent[];
  initialSubscribers: EventNotificationSubscriber[];
  role: StaffRole;
}) {
  const allowed = permissionsFor(role);
  const tabs = TABS.filter((entry) => allowed.includes(entry.permission));
  const [tab, setTab] = useState(tabs[0]?.id ?? "overview");
  const current = useMemo(() => tabs.find((entry) => entry.id === tab) ?? tabs[0], [tab, tabs]);

  return (
    <div>
      <div className="-mx-5 mt-6 flex gap-2 overflow-x-auto px-5 pb-2">
        {tabs.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className={`pill shrink-0 ${tab === entry.id ? "pill-on" : ""}`}
            aria-pressed={tab === entry.id}
            onClick={() => setTab(entry.id)}
          >
            {entry.label}
          </button>
        ))}
      </div>
      <p className="sr-only">{current?.label}</p>
      <div hidden={tab !== "overview"}>
        <AdminOverview />
      </div>
      <div hidden={tab !== "events"}>
        <AdminReminders />
        <AdminCheckin />
        <AdminEvents initialEvents={initialEvents} />
      </div>
      <div hidden={tab !== "content"}>
        <AdminSiteContent />
      </div>
      <div hidden={tab !== "spotlight"}>
        <AdminSpotlight />
      </div>
      <div hidden={tab !== "moderation"}>
        <AdminModeration />
      </div>
      <div hidden={tab !== "media"}>
        <AdminMedia />
      </div>
      <div hidden={tab !== "inquiries"}>
        <AdminInquiries />
      </div>
      <div hidden={tab !== "sponsorships"}>
        <AdminSponsorships />
      </div>
      <div hidden={tab !== "subscribers"}>
        <AdminSubscribers initialSubscribers={initialSubscribers} />
      </div>
      <div hidden={tab !== "customers"}>
        <AdminCustomers />
      </div>
      <div hidden={tab !== "reviews"}>
        <AdminReviews />
      </div>
      <div hidden={tab !== "restock"}>
        <AdminBackInStock />
      </div>
      <div hidden={tab !== "staff"}>
        <AdminStaff />
      </div>
      <div hidden={tab !== "settings"}>
        <AdminSettings />
      </div>
      <div hidden={tab !== "security"}>
        <AdminSecurity />
      </div>
    </div>
  );
}
