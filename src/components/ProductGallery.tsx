"use client";

import { useEffect, useRef, useState } from "react";
import type { ShopImage } from "@/lib/types";

export function ProductGallery({ images, name }: { images: ShopImage[]; name: string }) {
  const photos = images.length > 0 ? images : [{ url: "", alt: name }];
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const startX = useRef<number | null>(null);
  const current = photos[Math.min(index, photos.length - 1)] ?? photos[0];

  function go(next: number) {
    const total = photos.length;
    setIndex(((next % total) + total) % total);
  }

  useEffect(() => {
    if (!zoom) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setZoom(false);
      if (event.key === "ArrowRight") go(index + 1);
      if (event.key === "ArrowLeft") go(index - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom, index]);

  return (
    <div>
      <div
        className="relative flex h-[42vh] min-h-[240px] items-center justify-center bg-[#2a2a2a] md:h-auto md:min-h-[70vh] md:border md:border-white/10"
        onTouchStart={(event) => {
          startX.current = event.changedTouches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          if (startX.current == null) return;
          const delta = (event.changedTouches[0]?.clientX ?? startX.current) - startX.current;
          startX.current = null;
          if (Math.abs(delta) < 40) return;
          go(delta < 0 ? index + 1 : index - 1);
        }}
      >
        {current.url ? (
          <button type="button" className="h-full w-full" onClick={() => setZoom(true)} aria-label={`Zoom ${current.alt || name}`}>
            <img src={current.url} alt={current.alt || name} className="h-full w-full object-contain" />
          </button>
        ) : (
          <p className="text-sm text-white/50">Photo coming soon.</p>
        )}
        {photos.length > 1 ? (
          <>
            <button
              type="button"
              className="absolute left-2 top-1/2 h-11 w-11 -translate-y-1/2 border border-white/20 bg-ink/80 text-lg"
              aria-label="Previous photo"
              onClick={() => go(index - 1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="absolute right-2 top-1/2 h-11 w-11 -translate-y-1/2 border border-white/20 bg-ink/80 text-lg"
              aria-label="Next photo"
              onClick={() => go(index + 1)}
            >
              ›
            </button>
            <p className="absolute bottom-2 right-3 text-xs font-bold text-white/70">
              {index + 1} / {photos.length}
            </p>
          </>
        ) : null}
      </div>
      {photos.length > 1 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto px-5 pb-1 md:px-0">
          {photos.map((photo, photoIndex) => (
            <button
              key={`${photo.url}-${photoIndex}`}
              type="button"
              className={`h-16 w-16 shrink-0 border ${photoIndex === index ? "border-accent" : "border-white/15"} bg-[#2a2a2a]`}
              aria-label={`Show photo ${photoIndex + 1}`}
              aria-pressed={photoIndex === index}
              onClick={() => setIndex(photoIndex)}
            >
              <img src={photo.url} alt="" className="h-full w-full object-contain" />
            </button>
          ))}
        </div>
      ) : null}
      {zoom && current.url ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="Product photo zoom">
          <button type="button" className="absolute right-4 top-4 btn btn-ghost" onClick={() => setZoom(false)}>
            Close
          </button>
          {photos.length > 1 ? (
            <>
              <button type="button" className="absolute left-3 top-1/2 h-12 w-12 -translate-y-1/2 border border-white/20 bg-ink/80 text-2xl" aria-label="Previous photo" onClick={() => go(index - 1)}>
                ‹
              </button>
              <button type="button" className="absolute right-3 top-1/2 h-12 w-12 -translate-y-1/2 border border-white/20 bg-ink/80 text-2xl" aria-label="Next photo" onClick={() => go(index + 1)}>
                ›
              </button>
            </>
          ) : null}
          <img src={current.url} alt={current.alt || name} className="max-h-[90vh] max-w-full object-contain" />
        </div>
      ) : null}
    </div>
  );
}
