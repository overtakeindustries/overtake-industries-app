import type { Metadata } from "next";
import Link from "next/link";
import { EmptyEvents } from "@/components/EmptyEvents";
import { EventNotifyForm } from "@/components/EventNotifyForm";
import { ProductCard } from "@/components/ProductCard";
import { RsvpControls } from "@/components/RsvpControls";
import { getRsvp, hasUpcomingPublishedEvent, listProducts, listUpcomingEvents } from "@/lib/db";
import { eventParts } from "@/lib/format";
import { getViewer } from "@/lib/identity";
import { HOME_DESCRIPTION, HOME_TITLE, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  path: "/",
  absoluteTitle: true,
});

export default async function HomePage() {
  const [products, upcomingEvents, hasUpcoming, viewer] = await Promise.all([
    listProducts(),
    listUpcomingEvents(),
    hasUpcomingPublishedEvent(),
    getViewer(),
  ]);
  const featured = products.filter((product) => product.featured);
  const nextEvent = upcomingEvents[0] ?? null;
  const when = nextEvent ? eventParts(nextEvent.startsAt) : null;
  const rsvp = viewer.user && nextEvent ? await getRsvp(viewer.user.id, nextEvent.id) : null;

  return (
    <div>
      <section className="relative flex min-h-[calc(100svh-58px-8rem)] flex-col justify-end md:min-h-[calc(100svh-58px)]">
        <img
          src="/brand/hero.jpg"
          alt="Black Challenger with the Overtake Industries windshield banner, parked on a snowy road"
          className="absolute inset-0 h-full w-full object-cover object-[center_35%]"
          fetchPriority="high"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-black/35" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/20 to-transparent" />
        <div className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-8 pt-16">
          <img src="/brand/logo-white.png" alt="Overtake Industries" className="h-28 w-auto md:h-36" />
          <p className="mt-4 text-xs font-extrabold uppercase tracking-[0.22em] text-accent-bright [text-shadow:0_1px_10px_rgba(0,0,0,0.95)]">
            Victorville · Est. May 1, 2025
          </p>
          <h1 className="mt-2 max-w-xl text-5xl font-extrabold leading-[0.92] tracking-tight md:text-7xl">Fuel the movement.</h1>
          <p className="mt-4 max-w-xl text-base text-white/80 md:text-lg">
            Automotive culture. Exclusive experiences. Signature streetwear. Built for those who refuse to blend in.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/shop" className="btn btn-primary">
              Shop OTI gear
            </Link>
            {hasUpcoming ? (
              <Link href="/events" className="btn btn-ghost">
                Upcoming events
              </Link>
            ) : (
              <Link href="/#about" className="btn btn-ghost">
                Explore OTI
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="bg-accent text-white">
        <p className="mx-auto max-w-6xl px-5 py-3 text-center text-xs font-extrabold uppercase tracking-[0.22em] md:text-sm">
          Pull up · Be seen · Rep your ride
        </p>
      </div>

      <section className="mx-auto max-w-6xl px-5 py-12">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Hot drops</p>
            <h2 className="text-3xl font-extrabold">Featured merchandise</h2>
          </div>
          <Link href="/shop" className="text-sm font-extrabold uppercase tracking-[0.12em] text-accent-bright">
            View all
          </Link>
        </div>
        <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-2 snap-x snap-mandatory lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
          {featured.map((product) => (
            <div key={product.slug} className="w-[72%] shrink-0 snap-start sm:w-[42%] lg:w-auto">
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-12" id="events">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">On the calendar</p>
        <h2 className="mt-2 text-3xl font-extrabold">Upcoming events</h2>
        {nextEvent && when ? (
          <article className="mt-4 grid gap-4 border border-white/10 bg-[#121212] p-3 sm:grid-cols-[140px_1fr] sm:p-4">
            <img src={nextEvent.flyer} alt={nextEvent.title} className="aspect-[3/4] w-full object-cover sm:h-full" />
            <div className="flex flex-col justify-center py-1">
              {nextEvent.featured ? <span className="featured-badge w-fit">Featured</span> : null}
              <h3 className="mt-3 text-2xl font-extrabold leading-tight">{nextEvent.title}</h3>
              <p className="mt-2 text-sm text-white/75">
                {when.weekday} {when.month} {when.day}, {when.year} · {when.time} Pacific
              </p>
              <p className="text-sm text-white/75">{nextEvent.locationName}</p>
              <p className="mt-2 max-w-xl text-sm text-white/60">{nextEvent.summary}</p>
              <div className="mt-4">
                <RsvpControls eventId={nextEvent.id} slug={nextEvent.slug} initial={rsvp} loggedIn={Boolean(viewer.user)} />
              </div>
              <Link href="/events" className="btn btn-ghost mt-4 w-fit">
                All events
              </Link>
            </div>
          </article>
        ) : (
          <div className="mt-4">
            <EmptyEvents />
          </div>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14" id="about">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">About Overtake Industries</p>
        <h2 className="mt-2 max-w-3xl text-4xl font-extrabold leading-tight md:text-5xl">BUILT IN THE HIGH DESERT.</h2>
        <div className="mt-6 max-w-3xl space-y-4 text-sm leading-relaxed text-white/80 md:text-base">
          <p>
            Founded on May 1, 2025, in Victorville, California, Overtake Industries is an automotive lifestyle and entertainment brand built on
            ambition, individuality and a genuine passion for car culture.
          </p>
          <p>
            From exclusive automotive experiences and cinematic media to signature streetwear and performance-inspired products, OTI brings
            together individuals who share a passion for standing out and pushing boundaries.
          </p>
          <p>
            Our mission is to create a community where enthusiasts can connect, showcase their builds and represent a culture built on respect,
            creativity and determination.
          </p>
          <p>Born in Southern California. Driven by a vision that extends far beyond it.</p>
          <p className="pt-2 font-extrabold uppercase tracking-[0.16em] text-white">
            OVERTAKE INDUSTRIES
            <span className="mt-1 block font-bold normal-case tracking-normal text-white/80">Fuel the movement.</span>
          </p>
        </div>
      </section>

      <section className="border-t border-white/10" id="notify">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Stay connected</p>
          <h2 className="mt-2 text-3xl font-extrabold">Newsletter / event notifications</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/75">
            Get official announcements, exclusive access, and upcoming experiences from Overtake Industries.
          </p>
          <EventNotifyForm />
        </div>
      </section>
    </div>
  );
}
