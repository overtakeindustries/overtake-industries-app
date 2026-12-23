import type { Metadata } from "next";
import Link from "next/link";
import { CommunityComments } from "@/components/CommunityComments";
import { SpotlightCard, SubmitBuildCard } from "@/components/SpotlightCard";
import { listApprovedSpotlights } from "@/lib/community";
import { getViewer } from "@/lib/identity";
import { listComments } from "@/lib/lounge";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "OTI Build Spotlight",
  description: "Approved Overtake Industries Build Spotlight features from real member cars.",
  path: "/spotlight",
});

export default async function SpotlightPage() {
  const { user } = await getViewer();
  const builds = await listApprovedSpotlights();
  const comments = await Promise.all(builds.map((build) => listComments(user?.id ?? null, "spotlight", { spotlightId: build.id })));
  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Community</p>
      <h1 className="text-4xl font-extrabold">OTI Build Spotlight</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70">
        Featured member builds appear here only after OTI reviews and approves a submission.
      </p>
      <div className="mt-6">
        <Link href="/spotlight/submit" className="btn btn-primary">
          Submit Your Build
        </Link>
      </div>
      {builds.length === 0 ? (
        <div className="mt-8">
          <SubmitBuildCard />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {builds.map((build, index) => (
            <div key={build.id}>
              <SpotlightCard build={build} />
              <CommunityComments
                kind="spotlight"
                spotlightId={build.id}
                initialComments={comments[index] ?? []}
                loggedIn={Boolean(user)}
                loginNext="/spotlight"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
