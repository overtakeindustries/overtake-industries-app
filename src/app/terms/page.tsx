import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/LegalPage";

import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Terms of Service",
  description: "Terms for using the Overtake Industries LLC shop and events app, including accounts, bags, RSVPs, and order requests.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <LegalPage kicker="Legal" title="Terms of Service" updated="December 22, 2026">
      <LegalSection title="Agreement">
        <p>
          These Terms of Service govern use of the Overtake Industries LLC shop and events app. By using the app, creating an account, saving a bag, sending an RSVP, joining a waitlist, submitting a contact form, or submitting an order request, you agree to these terms and to our{" "}
          <Link href="/privacy" className="font-bold text-white underline">
            Privacy Policy
          </Link>
          .
        </p>
        <p>
          Overtake Industries LLC is based in Victorville, California. Contact:{" "}
          <a href="mailto:overtakeindustry@gmail.com" className="font-bold text-white underline">
            overtakeindustry@gmail.com
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="The app">
        <p>
          This app lets you browse a selection of OTI merch, save a bag, create a shopper account, RSVP to listed events, and save an order request. It is a companion to the brand. Live paid purchases happen on{" "}
          <a href="https://overtakeindustries.store" className="font-bold text-white underline" target="_blank" rel="noreferrer">
            overtakeindustries.store
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="Accounts">
        <p>You must provide accurate account details and keep your password private. You are responsible for activity on your account. We may suspend or close an account that is used to abuse the app, other people, or the brand.</p>
      </LegalSection>

      <LegalSection title="Bags and order requests">
        <p>
          Adding items to the bag saves a selection. Checkout in this app saves an order request only. It does not charge a card, take payment, or ship merch. An order request is not a completed purchase. To buy now, use the live shop.
        </p>
        <p>Product names, photos, and prices shown here are a selection from the public OTI shop and may change.</p>
      </LegalSection>

      <LegalSection title="Events and RSVPs">
        <p>
          Event listings show official OTI meets when they are published. Saving Going or Interested records your response on your account. Going RSVPs receive a digital check-in pass. If an event is full, you may join a waitlist. An RSVP or waitlist entry does not sell a ticket, reserve a parking spot, or guarantee entry unless we say so for a specific event. Paid admission, if offered, will use Shopify or another payment setup when that is enabled. If you mark Interested on a published event, we may email one reminder about 3 days before it starts. Use the unsubscribe link in that email to stop reminder emails. Get Event Notifications saves your email so we can send official announcements. Event attendance is also covered by the Event Terms, Community Guidelines, and Media Release pages.
        </p>
      </LegalSection>

      <LegalSection title="Acceptable use">
        <p>Do not misuse the app, attempt to access another person’s account or admin tools, scrape the service in a way that harms it, or use it for unlawful activity.</p>
      </LegalSection>

      <LegalSection title="Brand content">
        <p>OTI names, logos, photos, and event materials belong to Overtake Industries LLC or their respective owners. You may not copy them for commercial use without permission.</p>
      </LegalSection>

      <LegalSection title="Disclaimer">
        <p>The app is provided as available. We work to keep listings accurate, but we do not promise uninterrupted service or that every detail will always be current.</p>
      </LegalSection>

      <LegalSection title="Limitation of liability">
        <p>To the fullest extent allowed by law, Overtake Industries LLC is not liable for indirect or consequential losses arising from use of this app, including lost bags, RSVPs, or order requests after a hosting reset.</p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>We may update these terms. The date at the top of this page will change when we do. Continued use of the app after an update means you accept the revised terms.</p>
      </LegalSection>

      <LegalSection title="Governing law">
        <p>These terms are governed by the laws of the State of California, without regard to conflict-of-law rules.</p>
      </LegalSection>
    </LegalPage>
  );
}
