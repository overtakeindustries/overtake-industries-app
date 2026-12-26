import type { Metadata } from "next";
import Link from "next/link";
import { SponsorshipForm } from "@/components/SponsorshipForm";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Sponsorships & Ambassadors",
  description:
    "Apply to represent Overtake Industries as a brand ambassador, product partner, or event and business sponsor. Built for car culture, meets, and shops that show up with respect.",
  path: "/sponsorships",
});

const tiers = [
  {
    kicker: "Tier 1",
    title: "Brand Ambassador",
    audience: "For enthusiasts and everyday builds.",
    points: [
      "10–15% follower discount code",
      "Sales commission on referred orders",
      "Personal OTI discount",
      "90-day review",
    ],
  },
  {
    kicker: "Tier 2",
    title: "Product Sponsorship",
    audience: "For standout builds, photographers, and local creators.",
    points: [
      "OTI detailing kits, refills, and decals",
      "Monthly content deliverables",
      "Meet representation",
      "90-day trial",
    ],
  },
  {
    kicker: "Tier 3",
    title: "Event / Business Sponsor",
    audience: "For car meets, local detailing, wrap, and performance shops, and community events.",
    points: [
      "OTI prize packs",
      "Co-branding or booth partnerships",
      "Wholesale shop partnerships",
    ],
  },
];

export default function SponsorshipsPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Partnerships</p>
      <h1 className="mt-2 text-4xl font-extrabold md:text-5xl">Sponsorships & Ambassadors</h1>
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-white/75 md:text-base">
        Overtake Industries is looking for people who actually live the culture: daily drivers, standout builds, photographers,
        shops, and meet organizers who show up with respect. This program is about representation, not a numbers game. Every
        application is reviewed. Approval is not automatic, and a partnership is confirmed only after OTI follows up.
      </p>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-white/75">
        Founded May 1, 2025 in Victorville, California, OTI is built for car culture, exclusive experiences, and gear that
        belongs on the lot. If you want to rep the brand, pick the tier that fits and send the form below.
      </p>

      <section className="mt-10">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">The program</p>
        <h2 className="mt-2 text-3xl font-extrabold">Three ways to work with OTI</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {tiers.map((tier) => (
            <article key={tier.title} className="border border-white/10 bg-[#121212] p-5">
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-accent-bright">{tier.kicker}</p>
              <h3 className="mt-2 text-2xl font-extrabold">{tier.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">{tier.audience}</p>
              <ul className="mt-4 space-y-2 text-sm text-white/80">
                {tier.points.map((point) => (
                  <li key={point} className="border-t border-white/10 pt-2">
                    {point}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-10 border border-white/10 bg-[#121212] p-5">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Code of conduct</p>
        <h2 className="mt-2 text-2xl font-extrabold">Zero tolerance on the lot</h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-white/75">
          Anyone representing OTI agrees to a zero-tolerance code of conduct: no street takeovers, reckless driving, or
          burnouts at meets. Keep vehicles legal and under control. If staff or venue security ask you to stop, stop. Read the{" "}
          <Link href="/community-guidelines" className="font-bold text-white underline">
            Community Guidelines
          </Link>{" "}
          and{" "}
          <Link href="/event-terms" className="font-bold text-white underline">
            Event Terms
          </Link>
          .
        </p>
      </section>

      <section className="mt-10 max-w-3xl" id="apply">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Apply</p>
        <h2 className="mt-2 text-3xl font-extrabold">Send an application</h2>
        <p className="mt-3 text-sm leading-relaxed text-white/75">
          Tell us who you are, where you are based, and how you would represent OTI. We follow up by email. For a general
          question, use{" "}
          <Link href="/contact" className="font-bold text-white underline">
            Contact Us
          </Link>
          .
        </p>
        <SponsorshipForm />
      </section>
    </div>
  );
}
