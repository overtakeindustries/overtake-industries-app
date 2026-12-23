import type { Metadata } from "next";
import { listPublishedMedia } from "@/lib/community";
import { imagePath } from "@/lib/image-path";
import { pageMetadata } from "@/lib/seo";
import { videoEmbedUrl } from "@/lib/video";

export const metadata: Metadata = pageMetadata({
  title: "Media",
  description: "Published Overtake Industries photography and video.",
  path: "/media",
});

export default async function MediaPage() {
  const items = await listPublishedMedia();
  return (
    <div className="mx-auto max-w-6xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">OTI Media</p>
      <h1 className="text-4xl font-extrabold">Media</h1>
      {items.length === 0 ? (
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
          Official photography and video will appear here after OTI publishes real media.
        </p>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {items.map((item) => {
            const embed = item.videoUrl ? videoEmbedUrl(item.videoUrl) : null;
            return (
              <article key={item.id} className="border border-white/10 bg-[#121212]">
                {item.kind === "photo" && item.imageId ? (
                  <img src={imagePath(item.imageId) ?? ""} alt={item.title} className="aspect-[4/3] w-full object-cover" />
                ) : embed ? (
                  <iframe title={item.title} src={embed} className="aspect-video w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
                ) : null}
                <div className="p-4">
                  <h2 className="text-xl font-extrabold">{item.title}</h2>
                  {item.caption ? <p className="mt-2 text-sm text-white/70">{item.caption}</p> : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
