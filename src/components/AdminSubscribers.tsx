"use client";

import { useState } from "react";
import { rsvpWhen } from "@/lib/format";
import type { EventNotificationSubscriber } from "@/lib/types";

export function AdminSubscribers({ initialSubscribers }: { initialSubscribers: EventNotificationSubscriber[] }) {
  const [subscribers, setSubscribers] = useState(initialSubscribers);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    const response = await fetch("/api/admin/event-notifications");
    const data = (await response.json()) as { subscribers?: EventNotificationSubscriber[]; error?: string };
    if (!response.ok) throw new Error(data.error || "Could not reload subscribers.");
    setSubscribers(data.subscribers ?? []);
  }

  async function remove(id: number) {
    setPendingId(id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/event-notifications/${id}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not remove that subscriber.");
      await refresh();
      setConfirmId(null);
      setNotice("Subscriber removed.");
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Could not remove that subscriber.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <section className="mt-8 border border-white/10 bg-[#121212] p-4">
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/45">Event notifications</p>
      <div className="mt-1 flex items-end justify-between gap-3">
        <h2 className="text-2xl font-extrabold">Subscriber list</h2>
        <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/45">
          {subscribers.length} {subscribers.length === 1 ? "subscriber" : "subscribers"}
        </p>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-white/65">
        Emails collected from Get Event Notifications. Remove an address if someone asks to be taken off the list.
      </p>
      <button
        type="button"
        className="btn btn-ghost mt-4"
        onClick={() => {
          const csv = ["email,created_at", ...subscribers.map((subscriber) => `${subscriber.email},${subscriber.createdAt}`)].join("\n");
          const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = "oti-subscribers.csv";
          link.click();
          URL.revokeObjectURL(url);
        }}
      >
        Export CSV
      </button>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-white/80">{notice}</p> : null}
      {subscribers.length === 0 ? (
        <p className="mt-4 text-sm text-white/65">No event notification subscribers yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
          {subscribers.map((subscriber) => (
            <li key={subscriber.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="break-all font-bold">{subscriber.email}</p>
                <p className="mt-1 text-sm text-white/55">{rsvpWhen(subscriber.createdAt)}</p>
              </div>
              {confirmId === subscriber.id ? (
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={pendingId === subscriber.id}
                  onClick={() => remove(subscriber.id)}
                >
                  {pendingId === subscriber.id ? "Removing…" : "Confirm remove"}
                </button>
              ) : (
                <button type="button" className="btn btn-ghost" onClick={() => setConfirmId(subscriber.id)}>
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
