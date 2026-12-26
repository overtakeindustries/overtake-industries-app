import { MemberAvatar } from "./MemberAvatar";
import { MemberEmblem } from "./MemberEmblem";
import { imagePath } from "@/lib/image-path";
import type { BuildSubmission } from "@/lib/types";

export function SpotlightCard({ build }: { build: BuildSubmission }) {
  const photos = build.photoIds.map((id) => imagePath(id)).filter(Boolean) as string[];
  const vehicle = [build.year, build.make, build.model].filter(Boolean).join(" ");
  return (
    <article className="border border-white/10 bg-[#121212]">
      {photos[0] ? <img src={photos[0]} alt={`${vehicle} owned by ${build.ownerName}`} className="aspect-[4/3] w-full object-cover" /> : null}
      {photos.length > 1 ? (
        <div className="grid grid-cols-4 gap-1 p-1">
          {photos.slice(1).map((photo) => (
            <img key={photo} src={photo} alt="" className="aspect-square w-full object-cover" />
          ))}
        </div>
      ) : null}
      <div className="space-y-3 p-4">
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-accent-bright">OTI Build Spotlight</p>
        <h3 className="text-2xl font-extrabold leading-tight">{vehicle}</h3>
        <div className="flex flex-wrap items-center gap-2">
          {build.author ? (
            <MemberAvatar
              name={build.author.displayName}
              imageId={build.author.avatarImageId}
              founder={build.author.isFounder}
              affiliationBadge={build.author.affiliationBadge}
              role={build.author.role}
              size="sm"
            />
          ) : null}
          <p className="text-sm text-white/70">
            {build.ownerName}
            {build.instagram ? ` · @${build.instagram}` : ""}
            {build.horsepower != null ? ` · ${build.horsepower} hp` : ""}
          </p>
          {build.author ? (
            <MemberEmblem
              isFounder={build.author.isFounder}
              role={build.author.role}
              affiliationBadge={build.author.affiliationBadge}
              size="compact"
            />
          ) : null}
        </div>
        {build.featuredDate ? <p className="text-xs uppercase tracking-[0.12em] text-white/45">Featured {build.featuredDate}</p> : null}
        <dl className="grid gap-2 text-sm text-white/75">
          <div>
            <dt className="font-extrabold text-white">Engine</dt>
            <dd>{build.engineMods}</dd>
          </div>
          <div>
            <dt className="font-extrabold text-white">Suspension</dt>
            <dd>{build.suspension}</dd>
          </div>
          <div>
            <dt className="font-extrabold text-white">Wheels and tires</dt>
            <dd>{build.wheelsTires}</dd>
          </div>
          <div>
            <dt className="font-extrabold text-white">Build story</dt>
            <dd>{build.buildStory}</dd>
          </div>
          <div>
            <dt className="font-extrabold text-white">Future plans</dt>
            <dd>{build.futurePlans}</dd>
          </div>
        </dl>
      </div>
    </article>
  );
}

export function SubmitBuildCard() {
  return (
    <div className="border border-white/10 bg-[#121212] p-5 sm:p-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-accent-bright">OTI Build Spotlight</p>
      <h2 className="mt-2 text-3xl font-extrabold leading-tight">Submit Your Build</h2>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/75">
        No featured builds are published yet. Send real photos and specs from your car. Every submission stays private until OTI reviews and approves it.
      </p>
      <a href="/spotlight/submit" className="btn btn-primary mt-5">
        Submit Your Build
      </a>
    </div>
  );
}
