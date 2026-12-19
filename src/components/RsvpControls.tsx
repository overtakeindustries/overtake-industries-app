"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { RsvpStatus } from "@/lib/types";

export function RsvpControls({
  eventId,
  slug,
  initial,
  loggedIn,
  sample = false,
}: {
  eventId: number;
  slug: string;
  initial: RsvpStatus | null;
  loggedIn: boolean;
  sample?: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<RsvpStatus | null>(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function choose(next: RsvpStatus) {
    if (!loggedIn) {
      router.push(`/login?next=${encodeURIComponent(`/events/${slug}`)}`);
      return;
    }
    const sending = status === next ? "none" : next;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, status: sending }),
      });
      const data = (await response.json()) as { error?: string; status?: RsvpStatus | null };
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/events/${slug}`)}`);
        return;
      }
      if (!response.ok) {
        setError(data.error || "Could not save that RSVP.");
        return;
      }
      setStatus(data.status ?? null);
      router.refresh();
    } catch {
      setError("Could not save that RSVP. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="pill" aria-pressed={status === "going"} disabled={pending} onClick={() => choose("going")}>
          Going
        </button>
        <button type="button" className="pill" aria-pressed={status === "interested"} disabled={pending} onClick={() => choose("interested")}>
          Interested
        </button>
      </div>
      <p className="mt-2 text-sm text-white/60" role="status">
        {status === "going"
          ? "You're going. Tap Going again to clear it."
          : status === "interested"
            ? "You're interested. Tap Interested again to clear it."
            : loggedIn
              ? "Save Going or Interested on your account."
              : "Log in to save an RSVP. Tapping either button takes you there."}
      </p>
      {sample ? (
        <p className="mt-1 text-sm text-white/50">This is a sample listing. Saving Going or Interested does not reserve a spot at a real event.</p>
      ) : null}
      {error ? <p className="mt-2 text-sm text-accent" role="alert">{error}</p> : null}
    </div>
  );
}
