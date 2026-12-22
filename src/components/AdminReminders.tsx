"use client";

import { useEffect, useState } from "react";

type ReminderStatus = {
  configured: boolean;
  due: number;
  reminded: number;
  optedOut: number;
  windowHours: number;
};

type ReminderRun = ReminderStatus & {
  dryRun: boolean;
  sent: number;
  skipped: number;
  failed: number;
};

export function AdminReminders() {
  const [status, setStatus] = useState<ReminderStatus | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState<"preview" | "send" | null>(null);

  async function load() {
    const response = await fetch("/api/admin/event-reminders");
    const data = (await response.json()) as ReminderStatus & { error?: string };
    if (!response.ok) throw new Error(data.error || "Could not load reminder status.");
    setStatus({
      configured: Boolean(data.configured),
      due: Number(data.due) || 0,
      reminded: Number(data.reminded) || 0,
      optedOut: Number(data.optedOut) || 0,
      windowHours: Number(data.windowHours) || 72,
    });
  }

  useEffect(() => {
    load().catch((loadError) => {
      setError(loadError instanceof Error ? loadError.message : "Could not load reminder status.");
    });
  }, []);

  async function run(dryRun: boolean) {
    setPending(dryRun ? "preview" : "send");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/event-reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun }),
      });
      const data = (await response.json()) as ReminderRun & { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not run event reminders.");
      await load();
      if (dryRun) {
        setNotice(
          data.configured
            ? `Preview: ${data.due} Interested ${data.due === 1 ? "RSVP is" : "RSVPs are"} due in the next ${data.windowHours} hours.`
            : `Preview: ${data.due} due. Email sending is not configured, so nothing was sent.`,
        );
      } else if (!data.configured) {
        setNotice("Email sending is not configured. Set RESEND_API_KEY to send reminders.");
      } else {
        setNotice(`Sent ${data.sent}. Skipped ${data.skipped}. Failed ${data.failed}.`);
      }
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : "Could not run event reminders.");
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="mt-8 border border-white/10 bg-[#121212] p-4">
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/45">Event reminders</p>
      <h2 className="mt-1 text-2xl font-extrabold">3-day Interested emails</h2>
      <p className="mt-2 text-sm leading-relaxed text-white/65">
        Sends one reminder to each Interested RSVP for a real event starting in the next 72 hours.
      </p>
      {status ? (
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-xs font-extrabold uppercase tracking-[0.12em] text-white/45">Email sending</dt>
            <dd className="mt-1 font-bold">{status.configured ? "Configured" : "Not configured"}</dd>
          </div>
          <div>
            <dt className="text-xs font-extrabold uppercase tracking-[0.12em] text-white/45">Due now</dt>
            <dd className="mt-1 font-bold">{status.due}</dd>
          </div>
          <div>
            <dt className="text-xs font-extrabold uppercase tracking-[0.12em] text-white/45">Already reminded</dt>
            <dd className="mt-1 font-bold">{status.reminded}</dd>
          </div>
          <div>
            <dt className="text-xs font-extrabold uppercase tracking-[0.12em] text-white/45">Unsubscribed</dt>
            <dd className="mt-1 font-bold">{status.optedOut}</dd>
          </div>
        </dl>
      ) : (
        <p className="mt-4 text-sm text-white/65">Loading reminder status…</p>
      )}
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-white/80">{notice}</p> : null}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-ghost" disabled={pending !== null} onClick={() => run(true)}>
          {pending === "preview" ? "Checking…" : "Preview due"}
        </button>
        <button type="button" className="btn btn-primary" disabled={pending !== null} onClick={() => run(false)}>
          {pending === "send" ? "Sending…" : "Send reminders"}
        </button>
      </div>
    </section>
  );
}
