import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckinPass } from "@/components/CheckinPass";
import { EventCountdown } from "@/components/EventCountdown";
import { RsvpControls } from "@/components/RsvpControls";
import { VendorApplyForm } from "@/components/VendorApplyForm";
import { WaitlistForm } from "@/components/WaitlistForm";
import { googleCalendarUrl } from "@/lib/calendar";
import { getEventBySlug, getRsvpPass } from "@/lib/db";
import { eventParts, money } from "@/lib/format";
import { getViewer } from "@/lib/identity";
import { appleMapsUrl, eventAddress, googleMapsUrl } from "@/lib/maps";
import { qrSvg } from "@/lib/qr";
import { listGalleryImages } from "@/lib/records";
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
  const pass = viewer.user ? await getRsvpPass(viewer.user.id, event.id) : null;
  const rsvp = pass?.status ?? null;
  const start = eventParts(event.startsAt);
  const end = event.endsAt ? eventParts(event.endsAt) : null;
  const upcoming = new Date(event.startsAt).getTime() > Date.now() && !event.canceledAt;
  const past = new Date(event.startsAt).getTime() <= Date.now();
  const gallery = past ? await listGalleryImages(event.id) : [];
  const full = event.remainingSpots === 0;
  const address = eventAddress(event.locationName, event.locationDetail);
  const svg = pass?.status === "going" && pass.checkin_token ? await qrSvg(pass.checkin_token) : null;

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
        {event.canceledAt ? (
          <p className="mt-3 border border-danger/40 bg-[#1a1010] p-3 text-sm text-danger">
            This event was canceled.{event.cancelMessage ? ` ${event.cancelMessage}` : ""}
          </p>
        ) : null}
        <h1 className="mt-3 text-4xl font-extrabold leading-tight">{event.title}</h1>
        {upcoming ? <EventCountdown startsAt={event.startsAt} /> : null}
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
            <dd className="mt-3 flex flex-wrap gap-2">
              <a className="btn btn-ghost" href={appleMapsUrl(event.locationName, event.locationDetail)} target="_blank" rel="noreferrer">
                Apple Maps
              </a>
              <a className="btn btn-ghost" href={googleMapsUrl(event.locationName, event.locationDetail)} target="_blank" rel="noreferrer">
                Google Maps
              </a>
            </dd>
          </div>
          {event.capacity != null ? (
            <div>
              <dt className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/45">Capacity</dt>
              <dd className="mt-1">
                {event.remainingSpots} {event.remainingSpots === 1 ? "spot" : "spots"} remaining of {event.capacity}
              </dd>
            </div>
          ) : null}
          <div>
            <dt className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/45">Admission</dt>
            <dd className="mt-1">{event.admissionType === "paid" ? "Paid admission" : "Free admission"}</dd>
            {event.gaPriceCents != null || event.gaLabel ? (
              <dd className="text-white/70">
                {event.gaLabel || "General Admission"}
                {event.gaPriceCents != null ? ` · ${money(event.gaPriceCents)}` : ""}
              </dd>
            ) : null}
            {event.vipPriceCents != null || event.vipLabel ? (
              <dd className="text-white/70">
                {event.vipLabel || "VIP"}
                {event.vipPriceCents != null ? ` · ${money(event.vipPriceCents)}` : ""}
              </dd>
            ) : null}
            {event.admissionType === "paid" ? (
              <dd className="mt-1 text-white/55">Online paid checkout connects through Shopify or payment setup when that is enabled. This page does not take payment.</dd>
            ) : null}
          </div>
        </dl>
        <p className="mt-5 text-sm leading-relaxed text-white/80">{event.description}</p>
        {event.rules ? (
          <div className="mt-5">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/45">Event rules</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-white/75">{event.rules}</p>
          </div>
        ) : null}
        <div className="mt-5 flex flex-wrap gap-2">
          <a className="btn btn-ghost" href={`/api/events/${event.slug}/calendar`}>
            Add to Calendar
          </a>
          <a
            className="btn btn-ghost"
            href={googleCalendarUrl({
              title: event.title,
              startsAt: event.startsAt,
              endsAt: event.endsAt,
              location: address,
              details: event.summary,
            })}
            target="_blank"
            rel="noreferrer"
          >
            Google Calendar
          </a>
        </div>
        {!event.canceledAt ? (
          <div className="mt-6">
            <RsvpControls eventId={event.id} slug={event.slug} initial={rsvp} loggedIn={Boolean(viewer.user)} />
          </div>
        ) : null}
        {full && !event.canceledAt ? (
          <WaitlistForm eventId={event.id} defaultName={viewer.user?.name} defaultEmail={viewer.user?.email} />
        ) : null}
        {svg && pass?.checkin_token ? <CheckinPass token={pass.checkin_token} svg={svg} checkedInAt={pass.checked_in_at} /> : null}
        {event.vendorRegistrationOpen && !event.canceledAt ? <VendorApplyForm eventId={event.id} /> : null}
        {gallery.length > 0 ? (
          <section className="mt-8">
            <h2 className="text-2xl font-extrabold">Event gallery</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
              {gallery.map((image) => (
                <figure key={image.id} className="border border-white/10">
                  <img src={image.image} alt={image.caption || event.title} className="aspect-square w-full object-cover" />
                  {image.caption ? <figcaption className="p-2 text-xs text-white/60">{image.caption}</figcaption> : null}
                </figure>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
