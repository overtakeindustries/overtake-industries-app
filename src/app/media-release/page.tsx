import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Photography & Media Release",
  description: "Notice of photography and videography at Overtake Industries events, and how to contact OTI about media requests.",
  path: "/media-release",
});

export default function MediaReleasePage() {
  return (
    <LegalPage kicker="Media" title="Photography & Media Release Information" updated="December 22, 2026">
      <LegalSection title="Event photography and video">
        <p>
          Overtake Industries events may be photographed and filmed for documentation, promotion, and brand media. By attending, you understand that you, your vehicle, and your guests may appear in photos or video captured at the event.
        </p>
      </LegalSection>
      <LegalSection title="How OTI uses event media">
        <p>Event media may appear on OTI websites, social channels, recaps, and promotional materials. We do not sell attendee contact lists with that media.</p>
      </LegalSection>
      <LegalSection title="Requests">
        <p>
          For a media question, a request about a specific photo, or a booking inquiry, use{" "}
          <Link href="/contact" className="font-bold text-white underline">
            Contact Us
          </Link>{" "}
          and choose Photography Bookings or Customer Support. You can also email{" "}
          <a href="mailto:overtakeindustry@gmail.com" className="font-bold text-white underline">
            overtakeindustry@gmail.com
          </a>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}
