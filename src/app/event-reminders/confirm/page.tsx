import type { Metadata } from "next";
import Link from "next/link";
import { confirmInterestedRsvp } from "@/lib/db";
import { readReminderToken } from "@/lib/reminder-tokens";

import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Confirm RSVP",
  description: "Confirm an Overtake Industries event RSVP from a reminder email.",
  path: "/event-reminders/confirm",
});

export default async function ConfirmReminderPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const payload = readReminderToken(token);
  if (!payload || payload.action !== "going" || !payload.eventId) {
    return (
      <ReminderResult
        kicker="Event reminder"
        title="That confirmation link is invalid or expired."
        body="Open the event page and tap Going if you still plan to pull up."
      />
    );
  }

  try {
    const result = await confirmInterestedRsvp(payload.userId, payload.eventId);
    return (
      <ReminderResult
        kicker="You're going"
        title={result.alreadyGoing ? "You're already marked Going." : "You're marked Going."}
        body={`${result.event.title} is on your account. See you there.`}
        eventSlug={result.event.slug}
      />
    );
  } catch {
    return (
      <ReminderResult
        kicker="Event reminder"
        title="Could not update that RSVP."
        body="The event or RSVP may have been removed. Open Events to check the latest listing."
      />
    );
  }
}

function ReminderResult({
  kicker,
  title,
  body,
  eventSlug,
}: {
  kicker: string;
  title: string;
  body: string;
  eventSlug?: string;
}) {
  return (
    <div className="mx-auto max-w-lg px-5 py-16">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-accent-bright">{kicker}</p>
      <h1 className="mt-2 text-4xl font-extrabold leading-tight">{title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-white/70">{body}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        {eventSlug ? (
          <Link href={`/events/${eventSlug}`} className="btn btn-primary">
            View event
          </Link>
        ) : (
          <Link href="/events" className="btn btn-primary">
            Events
          </Link>
        )}
        <Link href="/account" className="btn btn-ghost">
          Account
        </Link>
      </div>
    </div>
  );
}
