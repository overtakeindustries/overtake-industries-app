import type { Metadata } from "next";
import Link from "next/link";
import { EmptyEvents } from "@/components/EmptyEvents";
import { EventNotifyForm } from "@/components/EventNotifyForm";
import { ProductCard } from "@/components/ProductCard";
import { RsvpControls } from "@/components/RsvpControls";
import { SpotlightCard, SubmitBuildCard } from "@/components/SpotlightCard";
import { listFeaturedShopProducts } from "@/lib/catalog";
import { wishlistHandles } from "@/lib/commerce";
import { listApprovedSpotlights, listPublishedMedia } from "@/lib/community";
import { getRsvp, hasUpcomingPublishedEvent, listUpcomingEvents } from "@/lib/db";
import { imagePath } from "@/lib/image-path";
import { videoEmbedUrl } from "@/lib/video";
import { eventParts } from "@/lib/format";
import { getViewer } from "@/lib/identity";
import { getSiteContent } from "@/lib/records";
import { HOME_DESCRIPTION, HOME_TITLE, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  path: "/",
  absoluteTitle: true,
});

export default async function HomePage() {
  const [featured, upcomingEvents, hasUpcoming, viewer, content, spotlights, media] = await Promise.all([
    listFeaturedShopProducts(),
    listUpcomingEvents(),
    hasUpcomingPublishedEvent(),
    getViewer(),
    getSiteContent(),
    listApprovedSpotlights(),
    listPublishedMedia(),
  ]);
  const saved = viewer.user ? await wishlistHandles(viewer.user.id) : new Set<string>();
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
          <h1 className="mt-2 max-w-xl text-5xl font-extrabold leading-[0.92] tracking-tight md:text-7xl">{content.heroHeadline}</h1>
          <p className="mt-4 max-w-xl text-base text-white/80 md:text-lg">{content.heroDescription}</p>
          <div className="mt-6 flex max-w-xl flex-col gap-3 sm:max-w-none sm:flex-row sm:flex-wrap sm:items-center">
            <Link href="/shop" className="btn btn-primary">
              Shop OTI gear
            </Link>
            <Link
              href={viewer.user ? "/community" : "/signup"}
              className="btn btn-primary min-h-12 w-full sm:w-auto"
              data-hero-cta="community"
            >
              {viewer.user ? "EXPLORE THE COMMUNITY" : "JOIN THE OTI COMMUNITY"}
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
          {viewer.user ? null : (
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/90 [text-shadow:0_1px_12px_rgba(0,0,0,0.95)]">
              Create your free OTI account, showcase your ride, connect with the community, and stay up to date with upcoming experiences.
            </p>
          )}
        </div>
      </section>

      <div className="bg-accent text-white">
        <p className="mx-auto max-w-6xl px-5 py-3 text-center text-xs font-extrabold uppercase tracking-[0.22em] md:text-sm">
          {content.announcementBar}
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
              <ProductCard product={product} saved={saved.has(product.slug)} loggedIn={Boolean(viewer.user)} />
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

      <section className="mx-auto max-w-6xl px-5 pb-12" id="spotlight">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Community</p>
            <h2 className="text-3xl font-extrabold">OTI Build Spotlight</h2>
          </div>
          <Link href="/spotlight" className="text-sm font-extrabold uppercase tracking-[0.12em] text-accent-bright">
            View all
          </Link>
        </div>
        {spotlights.length === 0 ? (
          <SubmitBuildCard />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {spotlights.slice(0, 2).map((build) => (
              <SpotlightCard key={build.id} build={build} />
            ))}
          </div>
        )}
      </section>

      {media.length > 0 ? (
        <section className="mx-auto max-w-6xl px-5 pb-12" id="media">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">From the lot</p>
              <h2 className="text-3xl font-extrabold">Media</h2>
            </div>
            <Link href="/media" className="text-sm font-extrabold uppercase tracking-[0.12em] text-accent-bright">
              View all
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {media.slice(0, 3).map((item) => {
              const embed = item.videoUrl ? videoEmbedUrl(item.videoUrl) : null;
              return (
                <article key={item.id} className="border border-white/10 bg-[#121212]">
                  {item.kind === "photo" && item.imageId ? (
                    <img src={imagePath(item.imageId) ?? ""} alt={item.title} className="aspect-[4/3] w-full object-cover" />
                  ) : embed ? (
                    <iframe title={item.title} src={embed} className="aspect-video w-full" allowFullScreen />
                  ) : null}
                  <div className="p-3">
                    <h3 className="font-extrabold">{item.title}</h3>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="mx-auto max-w-6xl px-5 py-14" id="about">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">About Overtake Industries</p>
        <h2 className="mt-2 max-w-3xl text-4xl font-extrabold leading-tight md:text-5xl">{content.aboutHeadline}</h2>
        <div className="mt-6 max-w-3xl space-y-4 text-sm leading-relaxed text-white/80 md:text-base">
          {content.aboutCopy.split(/\n\s*\n/).map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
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
