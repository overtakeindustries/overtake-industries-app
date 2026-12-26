import type { Metadata } from "next";
import { FaqAccordion } from "@/components/FaqAccordion";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "FAQ",
  description: "Answers about Overtake Industries, events, RSVPs, waitlists, merchandise, shipping, returns, vendors, and sponsorships.",
  path: "/faq",
});

const items = [
  {
    question: "What is Overtake Industries?",
    answer:
      "Overtake Industries LLC is an automotive lifestyle and entertainment brand founded May 1, 2025 in Victorville, California. OTI covers car culture, exclusive experiences, cinematic media, and signature streetwear.",
  },
  {
    question: "How do event RSVPs work?",
    answer:
      "When an official event is published, you can mark Going or Interested after logging in. Going creates a digital check-in pass. Interested saves the event and may receive one reminder email about 3 days before a real event.",
  },
  {
    question: "What happens if an event is full?",
    answer:
      "If the owner sets a capacity and Going spots are taken, the event page shows remaining spots and a waitlist form. Waitlist signup does not guarantee entry.",
  },
  {
    question: "Where do I buy OTI merch?",
    answer:
      "Browse OTI merch in this app, add a style to your bag, and check out through Shopify. Guest checkout, shipping, tax, and confirmation emails are handled on the Shopify checkout page.",
  },
  {
    question: "How do shipping and returns work?",
    answer:
      "Shipping and return details are on the Shipping Policy and Return & Refund Policy pages. For a specific order, use Contact Us or the confirmation email from the shop that processed the purchase.",
  },
  {
    question: "How do I apply as a vendor or sponsor?",
    answer:
      "Apply on the Sponsorships page for ambassador, product, or event and business partnerships. Vendor applications still go through Contact Us, or from a published event page when vendor registration is open.",
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Help</p>
      <h1 className="mt-2 text-4xl font-extrabold">Frequently Asked Questions</h1>
      <p className="mt-3 text-sm leading-relaxed text-white/75">Straight answers about the brand, events, merch, and how to reach OTI.</p>
      <FaqAccordion items={items} />
    </div>
  );
}
