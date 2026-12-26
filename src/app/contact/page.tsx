import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/ContactForm";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Contact Us",
  description: "Contact Overtake Industries for customer support, merchandise, photography, events, sponsorships, partnerships, or vendor applications.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Support</p>
      <h1 className="mt-2 text-4xl font-extrabold">Contact Us</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/75">
        Send a message to Overtake Industries LLC in Victorville, California. Choose the category that fits, and we will follow up by email. For ambassador, product, or event partnerships, use the{" "}
        <Link href="/sponsorships" className="font-bold text-white underline">
          Sponsorships
        </Link>{" "}
        application.
        You can also write{" "}
        <a href="mailto:overtakeindustry@gmail.com" className="font-bold text-white underline">
          overtakeindustry@gmail.com
        </a>
        .
      </p>
      <ContactForm />
    </div>
  );
}
