"use client";

import { useEffect, useState } from "react";
import { rsvpWhen } from "@/lib/format";
import { SPONSORSHIP_STATUSES, SPONSORSHIP_TIERS, sponsorshipStatusLabel, sponsorshipTierLabel } from "@/lib/sponsorships";
import type { SponsorshipApplication, SponsorshipStatus } from "@/lib/types";

export function AdminSponsorships() {
  const [applications, setApplications] = useState<SponsorshipApplication[]>([]);
  const [status, setStatus] = useState("");
  const [tier, setTier] = useState("");
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load(nextStatus = status, nextTier = tier) {
    const params = new URLSearchParams();
    if (nextStatus) params.set("status", nextStatus);
    if (nextTier) params.set("tier", nextTier);
    const query = params.toString() ? `?${params.toString()}` : "";
    const response = await fetch(`/api/admin/sponsorships${query}`);
    const data = (await response.json()) as { applications?: SponsorshipApplication[]; error?: string };
    if (!response.ok) throw new Error(data.error || "Could not load sponsorship applications.");
    const next = data.applications ?? [];
    setApplications(next);
    setNotes(Object.fromEntries(next.map((application) => [application.id, application.adminNotes ?? ""])));
  }

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load sponsorship applications."));
  }, []);

  async function save(id: number, nextStatus: SponsorshipStatus) {
    setError("");
    setNotice("");
    const response = await fetch(`/api/admin/sponsorships/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus, adminNotes: notes[id] ?? "" }),
    });
    const data = (await response.json()) as { applications?: SponsorshipApplication[]; error?: string };
    if (!response.ok) {
      setError(data.error || "Could not update that sponsorship application.");
      return;
    }
    await load();
    setNotice("Application updated.");
  }

  return (
    <section className="mt-6">
      <h2 className="text-2xl font-extrabold">Sponsorship Applications</h2>
      <p className="mt-2 text-sm text-white/65">Review ambassador, product, and event or business applications. Nothing is published from this list.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label>
          <span className="field-label">Filter by status</span>
          <select
            className="field"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              load(event.target.value, tier).catch((loadError) =>
                setError(loadError instanceof Error ? loadError.message : "Could not load sponsorship applications."),
              );
            }}
          >
            <option value="">All statuses</option>
            {SPONSORSHIP_STATUSES.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="field-label">Filter by tier</span>
          <select
            className="field"
            value={tier}
            onChange={(event) => {
              setTier(event.target.value);
              load(status, event.target.value).catch((loadError) =>
                setError(loadError instanceof Error ? loadError.message : "Could not load sponsorship applications."),
              );
            }}
          >
            <option value="">All tiers</option>
            {SPONSORSHIP_TIERS.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-white/80">{notice}</p> : null}
      {applications.length === 0 ? <p className="mt-4 text-sm text-white/65">No sponsorship applications yet.</p> : null}
      <ul className="mt-4 space-y-4">
        {applications.map((application) => (
          <li key={application.id} className="border border-white/10 bg-[#121212] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="featured-badge">{sponsorshipTierLabel(application.tier)}</span>
              <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/45">{sponsorshipStatusLabel(application.status)}</span>
            </div>
            <h3 className="mt-2 text-xl font-extrabold">{application.name}</h3>
            <p className="break-all text-sm text-white/70">{application.email}</p>
            {application.phone ? <p className="text-sm text-white/70">{application.phone}</p> : null}
            <p className="mt-2 text-sm text-white/75">{application.location}</p>
            <p className="mt-2 text-sm text-white/70">
              {[
                application.instagram ? `Instagram @${application.instagram}` : null,
                application.tiktok ? `TikTok @${application.tiktok}` : null,
                application.youtube ? `YouTube @${application.youtube}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-white/80">{application.details}</p>
            <p className="mt-2 text-sm leading-relaxed text-white/70">{application.pitch}</p>
            <p className="mt-2 text-xs text-white/45">
              {application.conductAgreed ? "Code of conduct confirmed" : "Code of conduct missing"} · {rsvpWhen(application.createdAt)}
            </p>
            <label className="mt-4 block">
              <span className="field-label">Status</span>
              <select
                className="field"
                value={application.status}
                onChange={(event) => {
                  const nextStatus = event.target.value as SponsorshipStatus;
                  setApplications((current) =>
                    current.map((entry) => (entry.id === application.id ? { ...entry, status: nextStatus } : entry)),
                  );
                }}
              >
                {SPONSORSHIP_STATUSES.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 block">
              <span className="field-label">Internal notes</span>
              <textarea
                className="field min-h-24 py-3"
                value={notes[application.id] ?? ""}
                onChange={(event) => setNotes((current) => ({ ...current, [application.id]: event.target.value }))}
              />
            </label>
            <button type="button" className="btn btn-primary mt-3" onClick={() => save(application.id, application.status)}>
              Save review
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
