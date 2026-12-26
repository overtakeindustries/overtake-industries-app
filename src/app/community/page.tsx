import type { Metadata } from "next";
import Link from "next/link";
import { CommunityLounge } from "@/components/CommunityLounge";
import { MemberAvatar } from "@/components/MemberAvatar";
import { MemberEmblem } from "@/components/MemberEmblem";
import { SpotlightCard, SubmitBuildCard } from "@/components/SpotlightCard";
import { listApprovedSpotlights, listPublicGarages } from "@/lib/community";
import { getViewer } from "@/lib/identity";
import { listLoungePosts } from "@/lib/lounge";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Community",
  description: "OTI Build Spotlight features, public member garages, and the Community Lounge.",
  path: "/community",
});

export default async function CommunityPage() {
  const { user } = await getViewer();
  const [builds, members, lounge] = await Promise.all([listApprovedSpotlights(), listPublicGarages(), listLoungePosts(user?.id ?? null)]);
  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">OTI Community</p>
      <h1 className="text-4xl font-extrabold">Community</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70">
        Approved Build Spotlight features, public member garages, and the Community Lounge. Profiles stay private until a member opts in.
      </p>
      <div className="mt-6">
        <Link href="/spotlight/submit" className="btn btn-primary">
          Submit Your Build
        </Link>
      </div>

      <section className="mt-10">
        <h2 className="text-3xl font-extrabold">OTI Build Spotlight</h2>
        {builds.length === 0 ? (
          <div className="mt-4">
            <SubmitBuildCard />
          </div>
        ) : (
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            {builds.map((build) => (
              <SpotlightCard key={build.id} build={build} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-3xl font-extrabold">Public member garages</h2>
        {members.length === 0 ? (
          <p className="mt-3 text-sm text-white/65">No public member garages yet. Members can opt in from Account → Profile.</p>
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {members.map((member) => (
              <li key={member.username} className="border border-white/10 bg-[#121212] p-4">
                <div className="flex items-center gap-3">
                  <MemberAvatar
                    name={member.displayName}
                    imageId={member.avatarImageId}
                    founder={member.isFounder}
                    affiliationBadge={member.affiliationBadge}
                    size="md"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/community/${member.username}`} className="font-extrabold">
                        {member.displayName}
                      </Link>
                      <MemberEmblem isFounder={member.isFounder} affiliationBadge={member.affiliationBadge} size="compact" />
                    </div>
                    <p className="text-sm text-white/55">@{member.username}</p>
                  </div>
                </div>
                {member.bio ? <p className="mt-3 text-sm text-white/70">{member.bio}</p> : null}
                <p className="mt-2 text-xs uppercase tracking-[0.12em] text-white/45">
                  {member.vehicles.length} {member.vehicles.length === 1 ? "vehicle" : "vehicles"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <CommunityLounge initialFeed={lounge} loggedIn={Boolean(user)} />
    </div>
  );
}
