import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Return & Refund Policy",
  description: "How Overtake Industries handles returns, exchanges, damaged items, and refund requests for merchandise.",
  path: "/returns",
});

export default function ReturnsPage() {
  return (
    <LegalPage kicker="Support" title="Return & Refund Policy" updated="December 22, 2026">
      <LegalSection title="How to start a request">
        <p>
          Contact OTI before sending anything back. Use{" "}
          <Link href="/contact" className="font-bold text-white underline">
            Contact Us
          </Link>{" "}
          and choose Merchandise or Customer Support. Include your name, order reference, item, and photos if the item arrived damaged or incorrect.
        </p>
      </LegalSection>
      <LegalSection title="Returns and exchanges">
        <p>
          Unworn, unwashed merchandise in original condition may be eligible for a return or exchange. Final sale items, if marked that way on the live shop, are not eligible. We review each request and reply with the next step. This page does not promise a specific return window beyond what we confirm in writing for your order.
        </p>
      </LegalSection>
      <LegalSection title="Damaged or incorrect items">
        <p>
          If an item arrives damaged or is not what you ordered, contact us promptly with photos of the item and packaging. We will review the claim and arrange a replacement, exchange, or refund when the claim is confirmed.
        </p>
      </LegalSection>
      <LegalSection title="Refunds">
        <p>
          Approved refunds go back to the original payment method used on the live shop. This app does not collect card payments, so order requests saved here are not charged and do not need a refund.
        </p>
      </LegalSection>
      <LegalSection title="Event tickets">
        <p>RSVPs in this app are not paid tickets. If a paid ticket option is offered later, the event listing and checkout terms will explain any refund rules for that event.</p>
      </LegalSection>
    </LegalPage>
  );
}
