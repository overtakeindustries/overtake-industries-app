"use client";

import { useEffect, useState } from "react";
import { PhotoPicker } from "./PhotoPicker";
import { imagePath } from "@/lib/image-path";
import type { MediaItem } from "@/lib/types";

export function AdminMedia() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [kind, setKind] = useState<"photo" | "video">("photo");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [image, setImage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/admin/media");
    const data = (await response.json()) as { items?: MediaItem[]; error?: string };
    if (!response.ok) throw new Error(data.error || "Could not load media.");
    setItems(data.items ?? []);
  }

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load media."));
  }, []);

  return (
    <section className="mt-6">
      <h2 className="text-2xl font-extrabold">Media & Photography</h2>
      <p className="mt-2 text-sm text-white/65">Upload real photos or add YouTube/Vimeo embeds. Public pages only show published items.</p>
      <form
        className="mt-4 grid gap-3 border border-white/10 bg-[#121212] p-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const response = await fetch("/api/admin/media", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ kind, title, caption, image, videoUrl, published: false }),
          });
          const data = (await response.json()) as { items?: MediaItem[]; error?: string };
          if (!response.ok) {
            setError(data.error || "Could not save that media item.");
            return;
          }
          setItems(data.items ?? []);
          setTitle("");
          setCaption("");
          setVideoUrl("");
          setImage("");
        }}
      >
        <div className="flex gap-2">
          <button type="button" className={`pill ${kind === "photo" ? "pill-on" : ""}`} onClick={() => setKind("photo")}>
            Photo
          </button>
          <button type="button" className={`pill ${kind === "video" ? "pill-on" : ""}`} onClick={() => setKind("video")}>
            Video
          </button>
        </div>
        <input className="field" placeholder="Title" value={title} onChange={(event) => setTitle(event.target.value)} required />
        <input className="field" placeholder="Caption" value={caption} onChange={(event) => setCaption(event.target.value)} />
        {kind === "photo" ? (
          <PhotoPicker label={image ? "Replace photo" : "Upload photo"} onPicked={(photos) => setImage(photos[0] ?? "")} />
        ) : (
          <input className="field" placeholder="https://www.youtube.com/watch?v=..." value={videoUrl} onChange={(event) => setVideoUrl(event.target.value)} />
        )}
        {image ? <img src={image} alt="" className="h-32 w-32 object-cover" /> : null}
        <button className="btn btn-primary w-fit" type="submit">
          Save media
        </button>
      </form>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {items.length === 0 ? <p className="mt-4 text-sm text-white/65">No media uploaded yet.</p> : null}
      <ul className="mt-4 space-y-3">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 border border-white/10 bg-[#121212] p-3">
            <div className="flex items-center gap-3">
              {item.imageId ? <img src={imagePath(item.imageId) ?? ""} alt="" className="h-16 w-16 object-cover" /> : null}
              <div>
                <p className="font-bold">{item.title}</p>
                <p className="text-sm text-white/60">
                  {item.kind} · {item.published ? "Published" : "Unpublished"}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={async () => {
                  const response = await fetch(`/api/admin/media/${item.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ published: !item.published }),
                  });
                  const data = (await response.json()) as { items?: MediaItem[] };
                  if (response.ok) setItems(data.items ?? []);
                }}
              >
                {item.published ? "Unpublish" : "Publish"}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={async () => {
                  const response = await fetch(`/api/admin/media/${item.id}`, { method: "DELETE" });
                  const data = (await response.json()) as { items?: MediaItem[] };
                  if (response.ok) setItems(data.items ?? []);
                }}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
