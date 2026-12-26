"use client";

import { useEffect, useState } from "react";
import { AFFILIATION_ADMIN_OPTIONS } from "@/lib/affiliation";
import { rsvpWhen } from "@/lib/format";
import type { AdminCustomer, AffiliationBadge } from "@/lib/types";

export function AdminCustomers() {
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [savingId, setSavingId] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/admin/customers")
      .then(async (response) => {
        const data = (await response.json()) as { customers?: AdminCustomer[]; error?: string };
        if (!response.ok) throw new Error(data.error || "Could not load customers.");
        setCustomers(data.customers ?? []);
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load customers."));
  }, []);

  async function saveBadge(customer: AdminCustomer, affiliationBadge: AffiliationBadge | null) {
    setSavingId(customer.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ affiliationBadge }),
      });
      const data = (await response.json()) as { customers?: AdminCustomer[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not update that affiliation badge.");
      setCustomers(data.customers ?? []);
      setNotice(
        affiliationBadge
          ? `Saved ${AFFILIATION_ADMIN_OPTIONS.find((entry) => entry.id === affiliationBadge)?.label ?? "badge"} for ${customer.displayName}.`
          : `Cleared the affiliation badge for ${customer.displayName}.`,
      );
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not update that affiliation badge.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section className="mt-6">
      <h2 className="text-2xl font-extrabold">Customers</h2>
      <p className="mt-2 text-sm text-white/65">
        Registered accounts only. Password hashes are never shown. Assign an official OTI affiliation badge from each member row. Founder stays locked to the owner account.
      </p>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-white/80">{notice}</p> : null}
      {customers.length === 0 ? <p className="mt-4 text-sm text-white/65">No customer accounts yet.</p> : null}
      <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
        {customers.map((customer) => (
          <li key={customer.id} className="py-3">
            <p className="font-bold">{customer.displayName}</p>
            <p className="break-all text-sm text-white/70">{customer.email}</p>
            {customer.username ? <p className="text-sm text-white/55">@{customer.username}</p> : null}
            <p className="mt-1 text-sm text-white/55">
              Joined {rsvpWhen(customer.createdAt)} · {customer.rsvpCount} RSVPs · {customer.orderCount} orders
            </p>
            {customer.isFounder ? (
              <p className="mt-2 text-sm text-[#fae08c]">Founder · 1-of-1 gold badge. Affiliation badges cannot be assigned here.</p>
            ) : (
              <label className="mt-3 block max-w-sm">
                <span className="field-label">OTI affiliation badge</span>
                <select
                  className="field"
                  value={customer.affiliationBadge ?? ""}
                  disabled={savingId === customer.id}
                  onChange={(event) => {
                    const value = event.target.value;
                    saveBadge(customer, value ? (value as AffiliationBadge) : null);
                  }}
                >
                  {AFFILIATION_ADMIN_OPTIONS.map((entry) => (
                    <option key={entry.id || "none"} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
