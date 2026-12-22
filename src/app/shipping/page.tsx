import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Shipping Policy",
  description: "How Overtake Industries handles merchandise shipping, order questions, and delivery updates.",
  path: "/shipping",
});

export default function ShippingPage() {
  return (
    <LegalPage kicker="Support" title="Shipping Policy" updated="December 22, 2026">
      <LegalSection title="Where orders ship from">
        <p>
          Overtake Industries LLC sells merchandise through the live shop at overtakeindustries.store. This app can save a bag and an order request, but it does not currently charge a card or ship product on its own.
        </p>
      </LegalSection>
      <LegalSection title="Processing and delivery">
        <p>
          Processing time, carrier, and delivery estimates depend on the live shop listing and the shipping method chosen at checkout. We do not publish a guaranteed delivery window here because those details can change by product, destination, and carrier.
        </p>
        <p>Once a paid order ships, tracking is provided by the shop that processed the order, usually in the confirmation or shipping email.</p>
      </LegalSection>
      <LegalSection title="Addresses">
        <p>Enter a complete shipping address at checkout. OTI is not responsible for delays caused by an incomplete or incorrect address supplied by the customer.</p>
      </LegalSection>
      <LegalSection title="Order help">
        <p>
          If you need help with a shipment, missing tracking, or a delivery issue, use{" "}
          <Link href="/contact" className="font-bold text-white underline">
            Contact Us
          </Link>{" "}
          and choose Merchandise or Customer Support. Include the order reference from your confirmation email.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
