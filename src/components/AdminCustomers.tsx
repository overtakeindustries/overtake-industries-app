"use client";

import { useEffect, useState } from "react";
import { rsvpWhen } from "@/lib/format";
import type { AdminCustomer } from "@/lib/types";

export function AdminCustomers() {
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/customers")
      .then(async (response) => {
        const data = (await response.json()) as { customers?: AdminCustomer[]; error?: string };
        if (!response.ok) throw new Error(data.error || "Could not load customers.");
        setCustomers(data.customers ?? []);
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load customers."));
  }, []);

  return (
    <section className="mt-6">
      <h2 className="text-2xl font-extrabold">Customers</h2>
      <p className="mt-2 text-sm text-white/65">Registered accounts only. Password hashes are never shown.</p>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {customers.length === 0 ? <p className="mt-4 text-sm text-white/65">No customer accounts yet.</p> : null}
      <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
        {customers.map((customer) => (
          <li key={customer.id} className="py-3">
            <p className="font-bold">{customer.name}</p>
            <p className="break-all text-sm text-white/70">{customer.email}</p>
            <p className="mt-1 text-sm text-white/55">
              Joined {rsvpWhen(customer.createdAt)} · {customer.rsvpCount} RSVPs · {customer.orderCount} orders
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
