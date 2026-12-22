import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RsvpControls } from "@/components/RsvpControls";
import { getEventBySlug, getRsvp } from "@/lib/db";
import { eventParts } from "@/lib/format";
import { getViewer } from "@/lib/identity";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) {
    return pageMetadata({
      title: "Events",
      description: "Upcoming Overtake Industries events and official announcements.",
      path: `/events/${slug}`,
    });
  }
  return pageMetadata({
    title: event.title,
    description: event.summary,
    path: `/events/${event.slug}`,
    image: event.flyer.startsWith("data:") ? "/brand/hero.jpg" : event.flyer,
  });
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  const viewer = await getViewer();
  const rsvp = viewer.user ? await getRsvp(viewer.user.id, event.id) : null;
  const start = eventParts(event.startsAt);
  const end = event.endsAt ? eventParts(event.endsAt) : null;

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-5 py-8 lg:grid-cols-[minmax(0,420px)_1fr]">
      <img src={event.flyer} alt={event.title} className="w-full border border-white/10" />
      <div>
        <Link href="/events" className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/50">
          All events
        </Link>
        {event.featured ? (
          <div className="mt-3">
            <span className="featured-badge">Featured</span>
          </div>
        ) : null}
        <h1 className="mt-3 text-4xl font-extrabold leading-tight">{event.title}</h1>
        <dl className="mt-5 space-y-3 text-sm">
          <div>
            <dt className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/45">When</dt>
            <dd className="mt-1">
              {start.full}
              {end ? ` to ${end.time}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/45">Where</dt>
            <dd className="mt-1">{event.locationName}</dd>
            <dd className="text-white/60">{event.locationDetail}</dd>
          </div>
        </dl>
        <p className="mt-5 text-sm leading-relaxed text-white/80">{event.description}</p>
        <div className="mt-6">
          <RsvpControls eventId={event.id} slug={event.slug} initial={rsvp} loggedIn={Boolean(viewer.user)} />
        </div>
      </div>
    </div>
  );
}
