import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { RsvpControls } from "@/components/RsvpControls";
import { getNextEvent, getRsvp, listEvents, listProducts } from "@/lib/db";
import { eventParts } from "@/lib/format";
import { INSTAGRAM_URL } from "@/lib/brand";
import { getViewer } from "@/lib/identity";

export default async function HomePage() {
  const [products, nextEvent, events, viewer] = await Promise.all([listProducts(), getNextEvent(), listEvents(), getViewer()]);
  const featured = products.filter((product) => product.featured);
  const when = nextEvent ? eventParts(nextEvent.startsAt) : null;
  const rsvp = viewer.user && nextEvent ? await getRsvp(viewer.user.id, nextEvent.id) : null;
  const hasSamples = events.some((event) => event.isSample);
  const hasRealEvents = events.some((event) => !event.isSample);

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
          <p className="mt-4 text-xs font-extrabold uppercase tracking-[0.22em] text-accent-bright [text-shadow:0_1px_10px_rgba(0,0,0,0.95)]">Victorville · Est. May 1, 2025</p>
          <h1 className="mt-2 max-w-xl text-5xl font-extrabold leading-[0.92] tracking-tight md:text-7xl">Fuel the movement.</h1>
          <p className="mt-4 max-w-md text-base text-white/80 md:text-lg">Streetwear & gear for the bold. Built for the car scene.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/shop" className="btn btn-primary">Shop OTI gear</Link>
            <Link href={nextEvent ? `/events/${nextEvent.slug}` : "/events"} className="btn btn-ghost">
              {nextEvent?.isSample ? "Sample event" : "Next event"}
            </Link>
          </div>
        </div>
      </section>

      <div className="bg-accent text-white">
        <p className="mx-auto max-w-6xl px-5 py-3 text-center text-xs font-extrabold uppercase tracking-[0.22em] md:text-sm">
          Pull up · Be seen · Rep your ride
        </p>
      </div>

      {nextEvent && when ? (
        <section className="mx-auto max-w-6xl px-5 py-10" id="next-event">
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">{nextEvent.isSample ? "Sample event" : nextEvent.featured ? "Featured event" : "Next up"}</p>
          <article className="mt-4 grid gap-4 border border-white/10 bg-[#121212] p-3 sm:grid-cols-[140px_1fr] sm:p-4">
            <img src={nextEvent.flyer} alt={nextEvent.isSample ? `Sample flyer for ${nextEvent.title}` : nextEvent.title} className="aspect-[3/4] w-full object-cover sm:h-full" />
            <div className="flex flex-col justify-center py-1">
              {nextEvent.isSample ? <span className="sample-badge w-fit">Sample listing</span> : null}
              {!nextEvent.isSample && nextEvent.featured ? <span className="featured-badge w-fit">Featured</span> : null}
              <h2 className="mt-3 text-2xl font-extrabold leading-tight">{nextEvent.title}</h2>
              <p className="mt-2 text-sm text-white/75">
                {when.weekday} {when.month} {when.day}, {when.year} · {when.time} Pacific
              </p>
              <p className="text-sm text-white/75">{nextEvent.locationName}</p>
              <p className="mt-2 max-w-xl text-sm text-white/60">{nextEvent.summary}</p>
              <div className="mt-4">
                <RsvpControls eventId={nextEvent.id} slug={nextEvent.slug} initial={rsvp} loggedIn={Boolean(viewer.user)} sample={nextEvent.isSample} />
              </div>
            </div>
          </article>
        </section>
      ) : null}

      <section className="mx-auto max-w-6xl px-5 pb-12">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Hot drops</p>
            <h2 className="text-3xl font-extrabold">Featured merch</h2>
          </div>
          <Link href="/shop" className="text-sm font-extrabold uppercase tracking-[0.12em] text-accent-bright">View all</Link>
        </div>
        <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-2 snap-x snap-mandatory lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
          {featured.map((product) => (
            <div key={product.slug} className="w-[72%] shrink-0 snap-start sm:w-[42%] lg:w-auto">
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </section>

      <section className="relative min-h-[440px]">
        <img
          src="/brand/lineup.jpg"
          alt="A row of Challengers, one of them orange, parked along a desert road"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/55 to-black/20" />
        <div className="relative mx-auto flex min-h-[440px] max-w-6xl items-end px-5 py-12">
          <div className="max-w-xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-accent-bright">Night meets to city shoots</p>
            <h2 className="mt-2 text-5xl font-extrabold leading-none">Pull up. Be seen.</h2>
            <p className="mt-4 text-base leading-relaxed text-white/85">
              From night meets to city shoots, we create moments that leave a mark. Lock in your slot, rep your ride, and let’s make moves the OTI way.
            </p>
            <Link href="/events" className="btn btn-primary mt-6">{hasRealEvents ? "See events" : "See sample events"}</Link>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-5 py-14 md:grid-cols-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">The brand</p>
          <h2 className="mt-2 text-3xl font-extrabold leading-tight">Built in the High Desert.</h2>
        </div>
        <p className="text-sm leading-relaxed text-white/75">
          Overtake Industries LLC is an automotive lifestyle and entertainment brand. This app shows a selection of real product names, prices, and photos from the public OTI store.
        </p>
        <p className="text-sm leading-relaxed text-white/75">
          {hasSamples
            ? "Sample event cards are not dates on the real calendar. "
            : hasRealEvents
              ? "Upcoming meets are listed on the events page. "
              : "Official dates will be posted as they are locked in. "}
          Watch{" "}
          <a href={INSTAGRAM_URL} className="font-bold text-white underline" target="_blank" rel="noreferrer">
            @overtake__industries
          </a>{" "}
          for official meets, and use the live shop when you want to buy merch now.
        </p>
      </section>
    </div>
  );
}
