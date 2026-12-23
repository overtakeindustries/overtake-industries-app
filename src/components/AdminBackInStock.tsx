"use client";

import { useEffect, useState } from "react";
import type { BackInStockRequest } from "@/lib/types";

export function AdminBackInStock() {
  const [requests, setRequests] = useState<BackInStockRequest[]>([]);
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/admin/back-in-stock");
    const data = (await response.json()) as { requests?: BackInStockRequest[]; error?: string };
    if (!response.ok) throw new Error(data.error || "Could not load restock requests.");
    setRequests(data.requests ?? []);
  }

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load restock requests."));
  }, []);

  async function remove(id: number) {
    const response = await fetch(`/api/admin/back-in-stock/${id}`, { method: "DELETE" });
    if (!response.ok) return;
    await load();
  }

  return (
    <section className="mt-6">
      <h2 className="text-2xl font-extrabold">Back-in-stock requests</h2>
      <p className="mt-2 text-sm text-white/65">Emails left on sold-out styles. Follow up from this list when inventory returns.</p>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {requests.length === 0 ? <p className="mt-4 text-sm text-white/65">No restock requests yet.</p> : null}
      <ul className="mt-4 space-y-3">
        {requests.map((entry) => (
          <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 border border-white/10 bg-[#121212] p-4">
            <div>
              <p className="font-bold">{entry.email}</p>
              <p className="text-sm text-white/65">
                {entry.productHandle} · {entry.variantTitle || entry.variantId}
              </p>
            </div>
            <button type="button" className="btn btn-ghost" onClick={() => remove(entry.id)}>
              Remove
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
