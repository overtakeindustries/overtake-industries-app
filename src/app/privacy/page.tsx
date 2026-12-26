import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/LegalPage";

import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  description: "How Overtake Industries LLC collects, uses, and deletes account, RSVP, waitlist, notification, contact, and order data.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <LegalPage kicker="Legal" title="Privacy Policy" updated="December 23, 2026">
      <LegalSection title="Who we are">
        <p>
          This Privacy Policy explains how Overtake Industries LLC (“OTI,” “we,” “us”) handles information in this shop and events app. We are based in Victorville, California. Contact us at{" "}
          <a href="mailto:overtakeindustry@gmail.com" className="font-bold text-white underline">
            overtakeindustry@gmail.com
          </a>
          .
        </p>
        <p>
          This policy covers this app only. Purchases on the live shop at overtakeindustries.store are handled by that store and its own privacy practices.
        </p>
      </LegalSection>

      <LegalSection title="Information we collect">
        <p>We collect only what the app needs to run accounts, bags, RSVPs, waitlists, event notifications, contact submissions, vendor applications, sponsorship applications, order requests, My Garage, Build Spotlight, the Community Lounge, comments, Direct Messages, and moderation reports.</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-white">Accounts.</strong> Name, email address, and a password hash. We do not store the plain password. You can add a display name, username, bio, social links, profile photo, and notification preferences. Profiles stay private until you make them public.
          </li>
          <li>
            <strong className="text-white">Bags.</strong> The styles and quantities you add, tied to a guest cookie before login or to your account after login.
          </li>
          <li>
            <strong className="text-white">RSVPs and waitlists.</strong> Whether you mark an event Going or Interested, a check-in token for Going RSVPs, and waitlist name/email if an event is full. If you mark Interested, we may send one reminder email about 3 days before a real event, unless you unsubscribe.
          </li>
          <li>
            <strong className="text-white">Event notifications.</strong> The email address you submit to Get Event Notifications, used for official announcements and upcoming experiences.
          </li>
          <li>
            <strong className="text-white">Contact submissions.</strong> Name, email, inquiry category, and message sent through Contact Us.
          </li>
          <li>
            <strong className="text-white">Vendor applications.</strong> Name, email, business name, optional phone, and booth details when you apply for an event.
          </li>
          <li>
            <strong className="text-white">Sponsorship applications.</strong> Name, email, optional phone, tier, social handles, city or location, vehicle or business details, pitch, and code-of-conduct confirmation when you apply on the Sponsorships page.
          </li>
          <li>
            <strong className="text-white">Order requests.</strong> Name, email, optional phone number, shipping address, and the items in the bag. This app does not collect card numbers or charge a card.
          </li>
          <li>
            <strong className="text-white">My Garage and Build Spotlight.</strong> Vehicle details, photos, and build notes you save, plus Spotlight submissions you send for review. Public pages show a garage only if you opt in, and a Spotlight feature only after OTI approves it.
          </li>
          <li>
            <strong className="text-white">Community Lounge, comments, and Direct Messages.</strong> Posts, replies, comments, optional Lounge photos, private messages, block lists, mute status, and reports you send. Lounge posts and comments on public garages or published Spotlight features can be read by visitors. Direct Messages stay between the two members in the conversation, except when a member reports a thread for staff review.
          </li>
          <li>
            <strong className="text-white">Optional analytics.</strong> Google Analytics or Meta Pixel scripts load only if the owner enters an ID and turns tracking on. Do Not Track and Global Privacy Control are respected. Tracking stays off by default.
          </li>
          <li>
            <strong className="text-white">Technical data.</strong> Session and guest cookies, and basic server logs needed to keep the site running.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="How we use information">
        <p>We use this information to:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>Create and keep you signed in to your account</li>
          <li>Save your bag and move a guest bag onto your account after login</li>
          <li>Save RSVPs, waitlist entries, and digital check-in passes</li>
          <li>Send one pre-event reminder email when you RSVP Interested, and honor unsubscribe requests</li>
          <li>Save event notification emails and send official announcements</li>
          <li>Save contact submissions, vendor applications, and sponsorship applications so the owner can reply</li>
          <li>Save order requests and show your order history</li>
          <li>Let admin accounts manage events, inquiries, and notification subscribers</li>
          <li>Respond if you email us about your data</li>
        </ul>
        <p>We do not sell your personal information. We do not use this app for third-party advertising profiles.</p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>This app uses two first-party cookies that are needed for it to work:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-white">oti_session</strong> keeps you logged in for up to 30 days.
          </li>
          <li>
            <strong className="text-white">oti_guest</strong> keeps a guest bag on the phone before you log in, for up to 400 days.
          </li>
        </ul>
        <p>These cookies are HTTP-only and are not used to track you across other websites. You can clear them in your browser, which will sign you out and empty a guest bag.</p>
      </LegalSection>

      <LegalSection title="Where data is stored">
        <p>
          Account, bag, RSVP, reminder, notification, and order-request records are stored in the app database. Depending on how the site is hosted, that database may be a local SQLite file or a hosted Postgres database such as Supabase. Hosting, database, and email providers process the data only to run the service.
        </p>
      </LegalSection>

      <LegalSection title="How long we keep data">
        <p>
          We keep account, bag, RSVP, and order-request records while the account exists or until you ask us to delete them. Event notification emails stay on the subscriber list until you ask us to remove them. Session cookies expire after 30 days. Guest bag cookies expire after 400 days, or sooner if you clear cookies.
        </p>
      </LegalSection>

      <LegalSection title="Deleting your data">
        <p>
          You can delete your account from Account → Settings with your password and a DELETE confirmation. To access, correct, or delete your account, bag, RSVPs, notification email, or order requests, you can also email{" "}
          <a href="mailto:overtakeindustry@gmail.com" className="font-bold text-white underline">
            overtakeindustry@gmail.com
          </a>{" "}
          from the address on the account, or include enough detail for us to find the account. We will delete or update the records we control, unless we must keep a limited record for security, legal, or order-history reasons.
        </p>
      </LegalSection>

      <LegalSection title="Children">
        <p>This app is not directed at children under 13. We do not knowingly collect personal information from children under 13. If you believe a child has created an account, email us and we will delete it.</p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>If we update this policy, we will change the date at the top of this page. Continued use of the app after an update means you accept the revised policy.</p>
      </LegalSection>
    </LegalPage>
  );
}
