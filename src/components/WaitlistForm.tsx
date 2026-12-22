"use client";

import { useState } from "react";

export function WaitlistForm({
  eventId,
  defaultName,
  defaultEmail,
}: {
  eventId: number;
  defaultName?: string;
  defaultEmail?: string;
}) {
  const [name, setName] = useState(defaultName ?? "");
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, name, email }),
      });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) throw new Error(data.error || "Could not join the waitlist.");
      setNotice(data.message || "You're on the waitlist.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not join the waitlist.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 border border-white/10 bg-[#121212] p-4">
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/45">Waitlist</p>
      <p className="mt-2 text-sm text-white/70">This meet is full. Leave your name and email and we will keep you on file if a spot opens.</p>
      <div className="mt-4 grid gap-3">
        <label>
          <span className="field-label">Name</span>
          <input className="field" value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <label>
          <span className="field-label">Email</span>
          <input className="field" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>
      </div>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-white/80">{notice}</p> : null}
      <button className="btn btn-primary mt-4" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Join waitlist"}
      </button>
    </form>
  );
}
