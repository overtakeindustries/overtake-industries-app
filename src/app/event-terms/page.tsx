import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Event Terms & Conditions",
  description: "Attendance, safety, conduct, weather, and cancellation terms for Overtake Industries events.",
  path: "/event-terms",
});

export default function EventTermsPage() {
  return (
    <LegalPage kicker="Events" title="Event Terms & Conditions" updated="December 22, 2026">
      <LegalSection title="Attendance">
        <p>
          Saving Going or Interested records your response. It does not sell a ticket, reserve parking, or guarantee entry unless a specific event listing says otherwise. Follow posted arrival times, venue rules, and staff direction.
        </p>
      </LegalSection>
      <LegalSection title="Safety">
        <p>
          You are responsible for operating any vehicle legally and safely. Reckless driving, burnouts in unauthorized areas, racing on public roads, and ignoring staff or venue instructions are not allowed. OTI may refuse entry or remove anyone who creates a safety risk.
        </p>
      </LegalSection>
      <LegalSection title="Conduct">
        <p>
          Treat attendees, vendors, staff, and the venue with respect. Harassment, fighting, theft, and illegal activity are not allowed. See the{" "}
          <Link href="/community-guidelines" className="font-bold text-white underline">
            Community Guidelines
          </Link>
          .
        </p>
      </LegalSection>
      <LegalSection title="Weather and cancellation">
        <p>
          Outdoor meets can change with weather, venue access, or safety conditions. If an event is canceled, the listing will show that status. When email sending is configured, registered attendees may receive a cancellation notice. RSVPs are not paid tickets unless a future event listing says otherwise.
        </p>
      </LegalSection>
      <LegalSection title="Media">
        <p>
          Events may be photographed or filmed. See{" "}
          <Link href="/media-release" className="font-bold text-white underline">
            Photography & Media Release Information
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}
