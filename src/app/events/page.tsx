import type { Metadata } from "next";
import Link from "next/link";
import { RsvpControls } from "@/components/RsvpControls";
import { listEvents, listUserRsvps } from "@/lib/db";
import { eventParts } from "@/lib/format";
import { INSTAGRAM_URL } from "@/lib/brand";
import { getViewer } from "@/lib/identity";

export const metadata: Metadata = { title: "Events" };

export default async function EventsPage() {
  const [events, viewer] = await Promise.all([listEvents(), getViewer()]);
  const saved = viewer.user ? await listUserRsvps(viewer.user.id) : [];
  const rsvpByEvent = new Map(saved.map((item) => [item.event.id, item.status]));
  const hasSamples = events.some((event) => event.isSample);
  const hasRealEvents = events.some((event) => !event.isSample);

  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Meets, shows, nights</p>
      <h1 className="text-4xl font-extrabold">Events</h1>
      {hasSamples ? (
        <p className="mt-3 max-w-2xl border border-accent/40 bg-accent/10 p-3 text-sm leading-relaxed">
          These listings are samples so you can try an RSVP. They are not real Overtake Industries events, and the addresses are placeholders. Official dates will be posted on{" "}
          <a href={INSTAGRAM_URL} className="font-bold text-white underline" target="_blank" rel="noreferrer">
            Instagram
          </a>
          .
        </p>
      ) : hasRealEvents ? (
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70">
          Upcoming Overtake Industries meets. Save Going or Interested so you can find them again on your account.
        </p>
      ) : (
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70">
          No events are listed right now. Watch{" "}
          <a href={INSTAGRAM_URL} className="font-bold text-white underline" target="_blank" rel="noreferrer">
            Instagram
          </a>{" "}
          for the next meet.
        </p>
      )}
      <div className="mt-8 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => {
          const when = eventParts(event.startsAt);
          const rsvp = rsvpByEvent.get(event.id) ?? null;
          return (
            <article key={event.slug} className="flex flex-col border border-white/10 bg-[#121212]">
              <Link href={`/events/${event.slug}`}>
                <img src={event.flyer} alt={event.isSample ? `Sample flyer for ${event.title}` : event.title} className="aspect-[3/4] w-full object-cover" />
              </Link>
              <div className="flex flex-1 flex-col p-4">
                {event.isSample ? <span className="sample-badge w-fit">Sample listing</span> : null}
                {!event.isSample && event.featured ? <span className="featured-badge w-fit">Featured</span> : null}
                <h2 className="mt-3 text-xl font-extrabold leading-tight">
                  <Link href={`/events/${event.slug}`}>{event.title}</Link>
                </h2>
                <p className="mt-2 text-sm text-white/70">{when.full}</p>
                <p className="text-sm text-white/70">{event.locationName}</p>
                <p className="mt-2 text-sm text-white/55">{event.summary}</p>
                <div className="mt-4">
                  <RsvpControls eventId={event.id} slug={event.slug} initial={rsvp} loggedIn={Boolean(viewer.user)} sample={event.isSample} />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
