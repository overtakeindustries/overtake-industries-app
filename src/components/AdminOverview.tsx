"use client";

import { useEffect, useState } from "react";
import type { AdminOverview as Overview } from "@/lib/types";

export function AdminOverview() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/overview")
      .then(async (response) => {
        const data = (await response.json()) as { overview?: Overview; error?: string };
        if (!response.ok) throw new Error(data.error || "Could not load overview.");
        setOverview(data.overview ?? null);
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load overview."));
  }, []);

  const cards = overview
    ? [
        ["Accounts", overview.accounts],
        ["Published events", overview.publishedEvents],
        ["RSVPs", overview.rsvps],
        ["Waitlists", overview.waitlists],
        ["Subscribers", overview.subscribers],
        ["Inquiries", overview.inquiries],
        ["Vendor applications", overview.vendorApplications],
        ["Sponsorship applications", overview.sponsorshipApplications],
      ]
    : [];

  return (
    <section className="mt-6">
      <h2 className="text-2xl font-extrabold">Live counts</h2>
      <p className="mt-2 text-sm text-white/65">These numbers come from the site database. Shopify sales and traffic analytics will appear here once the shop is connected.</p>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        {cards.map(([label, value]) => (
          <div key={label} className="border border-white/10 bg-[#121212] p-4">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/45">{label}</p>
            <p className="mt-2 text-3xl font-extrabold">{value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
