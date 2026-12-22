import type { Metadata } from "next";
import Link from "next/link";
import { EmptyEvents } from "@/components/EmptyEvents";
import { RsvpControls } from "@/components/RsvpControls";
import { listPastEvents, listUpcomingEvents, listUserRsvps } from "@/lib/db";
import { eventParts } from "@/lib/format";
import { getViewer } from "@/lib/identity";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Events",
  description: "Upcoming Overtake Industries events, official announcements, and exclusive automotive experiences.",
  path: "/events",
});

export default async function EventsPage() {
  const [events, pastEvents, viewer] = await Promise.all([listUpcomingEvents(), listPastEvents(), getViewer()]);
  const saved = viewer.user ? await listUserRsvps(viewer.user.id) : [];
  const rsvpByEvent = new Map(saved.map((item) => [item.event.id, item.status]));

  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Meets, shows, nights</p>
      <h1 className="text-4xl font-extrabold">Events</h1>
      {events.length === 0 ? (
        <div className="mt-6">
          <EmptyEvents />
        </div>
      ) : (
        <>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70">
            Upcoming Overtake Industries meets. Save Going or Interested so you can find them again on your account.
          </p>
          <div className="mt-8 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => {
              const when = eventParts(event.startsAt);
              const rsvp = rsvpByEvent.get(event.id) ?? null;
              return (
                <article key={event.slug} className="flex flex-col border border-white/10 bg-[#121212]">
                  <Link href={`/events/${event.slug}`}>
                    <img src={event.flyer} alt={event.title} className="aspect-[3/4] w-full object-cover" />
                  </Link>
                  <div className="flex flex-1 flex-col p-4">
                    {event.featured ? <span className="featured-badge w-fit">Featured</span> : null}
                    <h2 className="mt-3 text-xl font-extrabold leading-tight">
                      <Link href={`/events/${event.slug}`}>{event.title}</Link>
                    </h2>
                    <p className="mt-2 text-sm text-white/70">{when.full}</p>
                    <p className="text-sm text-white/70">{event.locationName}</p>
                    {event.remainingSpots != null ? (
                      <p className="mt-1 text-sm text-white/60">
                        {event.remainingSpots} {event.remainingSpots === 1 ? "spot" : "spots"} remaining
                      </p>
                    ) : null}
                    <p className="mt-2 text-sm text-white/55">{event.summary}</p>
                    <div className="mt-4">
                      <RsvpControls eventId={event.id} slug={event.slug} initial={rsvp} loggedIn={Boolean(viewer.user)} />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
      {pastEvents.length > 0 ? (
        <section className="mt-12">
          <h2 className="text-3xl font-extrabold">Previous events</h2>
          <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
            {pastEvents.map((event) => (
              <li key={event.slug} className="py-4">
                <Link href={`/events/${event.slug}`} className="font-bold">
                  {event.title}
                </Link>
                <p className="text-sm text-white/60">
                  {eventParts(event.startsAt).full}
                  {event.canceledAt ? " · Canceled" : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
