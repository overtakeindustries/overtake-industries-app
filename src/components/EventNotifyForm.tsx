"use client";

import { useId, useState } from "react";

export function EventNotifyForm({
  submitLabel = "Get Event Notifications",
}: {
  submitLabel?: string;
}) {
  const emailId = useId();
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/event-notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as { error?: string; alreadySubscribed?: boolean };
      if (!response.ok) throw new Error(data.error || "Could not save that email.");
      setNotice(
        data.alreadySubscribed
          ? "You're already on the list for event notifications."
          : "You're on the list. We'll send official event announcements to that email.",
      );
      setEmail("");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not save that email.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-5 max-w-lg">
      <label htmlFor={emailId} className="field-label">
        Email
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id={emailId}
          className="field sm:flex-1"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@email.com"
        />
        <button className="btn btn-primary shrink-0" type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
      {error ? (
        <p className="mt-3 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-3 text-sm text-white/80" role="status">
          {notice}
        </p>
      ) : null}
    </form>
  );
}
