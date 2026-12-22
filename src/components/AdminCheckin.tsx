"use client";

import { useState } from "react";

type Pass = {
  token: string;
  eventTitle: string;
  attendeeName: string;
  checkedInAt: string | null;
  alreadyCheckedIn?: boolean;
};

export function AdminCheckin() {
  const [token, setToken] = useState("");
  const [pass, setPass] = useState<Pass | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function lookup(confirm: boolean) {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/admin/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, confirm }),
      });
      const data = (await response.json()) as { error?: string; pass?: Pass };
      if (!response.ok) throw new Error(data.error || "Could not verify that pass.");
      setPass(data.pass ?? null);
    } catch (lookupError) {
      setPass(null);
      setError(lookupError instanceof Error ? lookupError.message : "Could not verify that pass.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mt-8 border border-white/10 bg-[#121212] p-4">
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/45">Digital check-in</p>
      <h2 className="mt-1 text-2xl font-extrabold">Scan or enter a pass</h2>
      <p className="mt-2 text-sm text-white/65">Paste the token from a Going RSVP QR pass, verify it, then check the guest in.</p>
      <label className="mt-4 block">
        <span className="field-label">Check-in token</span>
        <input className="field" value={token} onChange={(event) => setToken(event.target.value.toUpperCase())} placeholder="OTI-..." />
      </label>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {pass ? (
        <div className="mt-3 text-sm">
          <p className="font-bold">{pass.attendeeName}</p>
          <p className="text-white/65">{pass.eventTitle}</p>
          <p className="mt-1 text-white/55">{pass.checkedInAt ? "Already checked in." : "Pass is valid and not checked in yet."}</p>
        </div>
      ) : null}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-ghost" disabled={pending} onClick={() => lookup(false)}>
          Verify
        </button>
        <button type="button" className="btn btn-primary" disabled={pending} onClick={() => lookup(true)}>
          Check in
        </button>
      </div>
    </section>
  );
}
