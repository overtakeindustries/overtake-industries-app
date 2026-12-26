import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CommunityComments } from "@/components/CommunityComments";
import { FounderProfileTitle } from "@/components/FounderProfileTitle";
import { MemberAvatar } from "@/components/MemberAvatar";
import { MemberEmblem } from "@/components/MemberEmblem";
import { MessageMemberButton } from "@/components/MessageMemberButton";
import { getPublicMember } from "@/lib/community";
import { FOUNDER_LOCATION } from "@/lib/founder";
import { imagePath } from "@/lib/image-path";
import { getViewer } from "@/lib/identity";
import { listComments, messagingStateForProfile } from "@/lib/lounge";
import { isPublicProfileUsername } from "@/lib/reserved-usernames";
import { pageMetadata } from "@/lib/seo";

function profileSlug(username: string) {
  try {
    return decodeURIComponent(username).trim().toLowerCase();
  } catch {
    return username.trim().toLowerCase();
  }
}

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  const slug = profileSlug(username);
  const member = isPublicProfileUsername(slug) ? await getPublicMember(slug) : null;
  if (!member) {
    return pageMetadata({
      title: "Profile unavailable",
      description: "This OTI member profile is private or could not be found.",
      path: `/community/${slug || username}`,
    });
  }
  return pageMetadata({
    title: member.displayName,
    description: member.bio || `${member.displayName} on Overtake Industries Community.`,
    path: `/community/${member.username}`,
  });
}

export default async function CommunityMemberPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const slug = profileSlug(username);
  const member = isPublicProfileUsername(slug) ? await getPublicMember(slug) : null;
  if (!member) notFound();
  const { user } = await getViewer();
  const [comments, messaging] = await Promise.all([
    listComments(user?.id ?? null, "garage", { username: member.username }),
    messagingStateForProfile(user?.id ?? null, member.username),
  ]);

  return (
    <div className="mx-auto max-w-4xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Public garage</p>
      <div className="mt-3 flex items-center gap-4">
        <MemberAvatar
          name={member.displayName}
          imageId={member.avatarImageId}
          founder={member.isFounder}
          affiliationBadge={member.affiliationBadge}
          size="lg"
        />
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-4xl font-extrabold">{member.displayName}</h1>
            <MemberEmblem isFounder={member.isFounder} affiliationBadge={member.affiliationBadge} size="regular" />
          </div>
          <p className="text-sm text-white/60">
            @{member.username}
            {member.isFounder ? ` · ${FOUNDER_LOCATION}` : ""}
          </p>
          {member.isFounder ? <FounderProfileTitle /> : null}
        </div>
      </div>
      {member.bio ? <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/75">{member.bio}</p> : null}
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        {member.instagram ? (
          <a className="text-accent-bright" href={`https://www.instagram.com/${member.instagram}/`} target="_blank" rel="noreferrer">
            Instagram
          </a>
        ) : null}
        {member.tiktok ? (
          <a className="text-accent-bright" href={`https://www.tiktok.com/@${member.tiktok}`} target="_blank" rel="noreferrer">
            TikTok
          </a>
        ) : null}
        {member.youtube ? (
          <a className="text-accent-bright" href={`https://www.youtube.com/@${member.youtube}`} target="_blank" rel="noreferrer">
            YouTube
          </a>
        ) : null}
        {member.website ? (
          <a className="text-accent-bright" href={member.website} target="_blank" rel="noreferrer">
            Website
          </a>
        ) : null}
      </div>
      {user && member.username ? (
        <div className="mt-5">
          <MessageMemberButton
            username={member.username}
            loggedIn
            canMessage={messaging.canMessage}
            threadId={messaging.threadId}
            acceptsDms={messaging.acceptsDms}
            blocked={messaging.blocked}
          />
        </div>
      ) : !user ? (
        <div className="mt-5">
          <MessageMemberButton username={member.username} loggedIn={false} canMessage={false} threadId={null} acceptsDms={member.acceptsDms} blocked={false} />
        </div>
      ) : null}

      <section className="mt-10">
        <h2 className="text-3xl font-extrabold">My Garage</h2>
        {member.vehicles.length === 0 ? (
          <p className="mt-3 text-sm text-white/65">This member has not added a vehicle yet.</p>
        ) : (
          <ul className="mt-4 space-y-6">
            {member.vehicles.map((vehicle) => (
              <li key={vehicle.id} className="border border-white/10 bg-[#121212] p-4">
                <h3 className="text-2xl font-extrabold">{[vehicle.year, vehicle.make, vehicle.model, vehicle.trim].filter(Boolean).join(" ")}</h3>
                {vehicle.horsepower != null ? <p className="mt-1 text-sm text-white/65">{vehicle.horsepower} hp</p> : null}
                {vehicle.photoIds[0] ? <img src={imagePath(vehicle.photoIds[0]) ?? ""} alt="" className="mt-3 aspect-[4/3] w-full object-cover" /> : null}
                {vehicle.specs ? <p className="mt-3 text-sm text-white/75">{vehicle.specs}</p> : null}
                {vehicle.modifications ? <p className="mt-2 text-sm text-white/75">{vehicle.modifications}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <CommunityComments
        kind="garage"
        username={member.username}
        initialComments={comments}
        loggedIn={Boolean(user)}
        loginNext={`/community/${member.username}`}
      />
    </div>
  );
}
