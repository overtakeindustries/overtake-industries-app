import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Community Guidelines",
  description: "Overtake Industries community guidelines for respect, vehicle safety, and zero harassment at events and online.",
  path: "/community-guidelines",
});

export default function CommunityGuidelinesPage() {
  return (
    <LegalPage kicker="Community" title="Community Guidelines" updated="December 22, 2026">
      <LegalSection title="Respect">
        <p>OTI is built for people who care about car culture. Show up with respect for other builds, other drivers, venue staff, neighbors, and the spaces we use.</p>
      </LegalSection>
      <LegalSection title="Vehicle safety">
        <p>Keep vehicles legal and under control. No reckless driving, no unauthorized stunts, and no behavior that puts people or property at risk. If staff or venue security ask you to stop, stop.</p>
      </LegalSection>
      <LegalSection title="Zero harassment">
        <p>Harassment, hate, threats, and unwanted contact are not allowed at OTI events or in OTI channels. If you experience or witness harassment, contact staff on site or use the Contact Us page.</p>
      </LegalSection>
      <LegalSection title="Lounge, comments, and messages">
        <p>The Community Lounge, garage comments, Build Spotlight comments, and Direct Messages are for real conversation between members. Do not spam, impersonate staff, share someone else’s private information, or use messages to harass another member.</p>
      </LegalSection>
      <LegalSection title="No NSFW content">
        <p>Keep posts, replies, comments, Direct Messages, and public profile text free of NSFW, pornographic, or sexually explicit content, including disguised spellings and adult links. OTI automatically blocks that content under these Community Guidelines.</p>
      </LegalSection>
      <LegalSection title="Enforcement">
        <p>OTI may refuse entry, remove someone from an event, or limit access to community features when these guidelines are broken. Members can report Lounge posts, replies, comments, and Direct Message threads. Staff can review automatic NSFW flags, remove content, and mute accounts from posting, commenting, or messaging.</p>
      </LegalSection>
    </LegalPage>
  );
}
