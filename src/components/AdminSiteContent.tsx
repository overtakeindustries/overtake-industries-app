"use client";

import { useEffect, useState } from "react";
import { DEFAULT_SITE_CONTENT, type SiteContent } from "@/lib/site-copy";

export function AdminSiteContent() {
  const [content, setContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    fetch("/api/admin/site-content")
      .then(async (response) => {
        const data = (await response.json()) as { content?: SiteContent; error?: string };
        if (!response.ok) throw new Error(data.error || "Could not load site content.");
        if (data.content) setContent(data.content);
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load site content."));
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/site-content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(content),
      });
      const data = (await response.json()) as { error?: string; content?: SiteContent };
      if (!response.ok) throw new Error(data.error || "Could not save site content.");
      if (data.content) setContent(data.content);
      setNotice("Homepage copy saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save site content.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-6 border border-white/10 bg-[#121212] p-4">
      <h2 className="text-2xl font-extrabold">Site Content</h2>
      <p className="mt-2 text-sm text-white/65">These fields default to the approved Phase 1 homepage copy until you edit them.</p>
      <div className="mt-4 grid gap-4">
        <label>
          <span className="field-label">Hero headline</span>
          <input className="field" value={content.heroHeadline} onChange={(event) => setContent({ ...content, heroHeadline: event.target.value })} />
        </label>
        <label>
          <span className="field-label">Hero description</span>
          <textarea className="field min-h-24 py-3" value={content.heroDescription} onChange={(event) => setContent({ ...content, heroDescription: event.target.value })} />
        </label>
        <label>
          <span className="field-label">Announcement bar</span>
          <input className="field" value={content.announcementBar} onChange={(event) => setContent({ ...content, announcementBar: event.target.value })} />
        </label>
        <label>
          <span className="field-label">About headline</span>
          <input className="field" value={content.aboutHeadline} onChange={(event) => setContent({ ...content, aboutHeadline: event.target.value })} />
        </label>
        <label>
          <span className="field-label">About copy</span>
          <textarea className="field min-h-40 py-3" value={content.aboutCopy} onChange={(event) => setContent({ ...content, aboutCopy: event.target.value })} />
        </label>
      </div>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-white/80">{notice}</p> : null}
      <button className="btn btn-primary mt-4" type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save homepage copy"}
      </button>
    </form>
  );
}
