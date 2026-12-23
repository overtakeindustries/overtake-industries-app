"use client";

import { useMemo, useState } from "react";
import { AdminBackInStock } from "./AdminBackInStock";
import { AdminCheckin } from "./AdminCheckin";
import { AdminCustomers } from "./AdminCustomers";
import { AdminEvents } from "./AdminEvents";
import { AdminInquiries } from "./AdminInquiries";
import { AdminOverview } from "./AdminOverview";
import { AdminReminders } from "./AdminReminders";
import { AdminReviews } from "./AdminReviews";
import { AdminSecurity } from "./AdminSecurity";
import { AdminSiteContent } from "./AdminSiteContent";
import { AdminSubscribers } from "./AdminSubscribers";
import type { AdminEvent, EventNotificationSubscriber } from "@/lib/types";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "events", label: "Events" },
  { id: "content", label: "Site Content" },
  { id: "inquiries", label: "Inquiries" },
  { id: "subscribers", label: "Subscribers" },
  { id: "customers", label: "Customers" },
  { id: "reviews", label: "Reviews" },
  { id: "restock", label: "Restock" },
  { id: "security", label: "Security" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function AdminDashboard({
  initialEvents,
  initialSubscribers,
}: {
  initialEvents: AdminEvent[];
  initialSubscribers: EventNotificationSubscriber[];
}) {
  const [tab, setTab] = useState<TabId>("overview");
  const current = useMemo(() => TABS.find((entry) => entry.id === tab) ?? TABS[0], [tab]);

  return (
    <div>
      <div className="-mx-5 mt-6 flex gap-2 overflow-x-auto px-5 pb-2">
        {TABS.map((entry) => (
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
      <p className="sr-only">{current.label}</p>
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
      <div hidden={tab !== "inquiries"}>
        <AdminInquiries />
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
      <div hidden={tab !== "security"}>
        <AdminSecurity />
      </div>
    </div>
  );
}
