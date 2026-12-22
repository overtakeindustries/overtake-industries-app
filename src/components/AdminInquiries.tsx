"use client";

import { useEffect, useState } from "react";
import { CONTACT_CATEGORIES, contactCategoryLabel } from "@/lib/contact";
import { rsvpWhen } from "@/lib/format";
import type { ContactSubmission } from "@/lib/types";

export function AdminInquiries() {
  const [inquiries, setInquiries] = useState<ContactSubmission[]>([]);
  const [category, setCategory] = useState("");
  const [error, setError] = useState("");

  async function load(nextCategory = category) {
    const query = nextCategory ? `?category=${encodeURIComponent(nextCategory)}` : "";
    const response = await fetch(`/api/admin/inquiries${query}`);
    const data = (await response.json()) as { inquiries?: ContactSubmission[]; error?: string };
    if (!response.ok) throw new Error(data.error || "Could not load inquiries.");
    setInquiries(data.inquiries ?? []);
  }

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load inquiries."));
  }, []);

  return (
    <section className="mt-6">
      <h2 className="text-2xl font-extrabold">Inquiries</h2>
      <label className="mt-4 block max-w-sm">
        <span className="field-label">Filter by category</span>
        <select
          className="field"
          value={category}
          onChange={(event) => {
            setCategory(event.target.value);
            load(event.target.value).catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load inquiries."));
          }}
        >
          <option value="">All categories</option>
          {CONTACT_CATEGORIES.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.label}
            </option>
          ))}
        </select>
      </label>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {inquiries.length === 0 ? <p className="mt-4 text-sm text-white/65">No contact inquiries yet.</p> : null}
      <ul className="mt-4 space-y-3">
        {inquiries.map((inquiry) => (
          <li key={inquiry.id} className="border border-white/10 bg-[#121212] p-4">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/45">{contactCategoryLabel(inquiry.category)}</p>
            <p className="mt-1 font-bold">{inquiry.name}</p>
            <p className="break-all text-sm text-white/70">{inquiry.email}</p>
            <p className="mt-2 text-sm leading-relaxed text-white/80">{inquiry.message}</p>
            <p className="mt-2 text-xs text-white/45">{rsvpWhen(inquiry.createdAt)}</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={async () => {
                  await fetch(`/api/admin/inquiries/${inquiry.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ read: true }),
                  });
                  await load();
                }}
              >
                {inquiry.readAt ? "Read" : "Mark read"}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={async () => {
                  await fetch(`/api/admin/inquiries/${inquiry.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ resolved: !inquiry.resolvedAt }),
                  });
                  await load();
                }}
              >
                {inquiry.resolvedAt ? "Reopen" : "Resolve"}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={async () => {
                  await fetch(`/api/admin/inquiries/${inquiry.id}`, { method: "DELETE" });
                  await load();
                }}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
