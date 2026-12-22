import type { Metadata } from "next";
import Link from "next/link";
import { optOutOfEventReminders, userOptedOutOfEventReminders } from "@/lib/db";
import { readReminderToken } from "@/lib/reminder-tokens";

import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Unsubscribe",
  description: "Unsubscribe from Overtake Industries event reminder emails.",
  path: "/event-reminders/unsubscribe",
});

export default async function UnsubscribeReminderPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const payload = readReminderToken(token);
  if (!payload || payload.action !== "unsubscribe") {
    return (
      <UnsubscribeResult
        title="That unsubscribe link is invalid or expired."
        body="Email overtakeindustry@gmail.com if you still want event reminder emails turned off."
      />
    );
  }

  try {
    const already = await userOptedOutOfEventReminders(payload.userId);
    if (!already) await optOutOfEventReminders(payload.userId);
    return (
      <UnsubscribeResult
        title="You're unsubscribed from event reminders."
        body="We won't send more 3-day reminder emails for Interested RSVPs. You can still RSVP and open events in the app."
      />
    );
  } catch {
    return (
      <UnsubscribeResult
        title="Could not update that preference."
        body="Email overtakeindustry@gmail.com and we will turn event reminder emails off."
      />
    );
  }
}

function UnsubscribeResult({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto max-w-lg px-5 py-16">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-accent-bright">Event reminders</p>
      <h1 className="mt-2 text-4xl font-extrabold leading-tight">{title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-white/70">{body}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/events" className="btn btn-primary">
          Events
        </Link>
        <Link href="/" className="btn btn-ghost">
          Home
        </Link>
      </div>
    </div>
  );
}
