"use client";

import { useEffect, useState } from "react";
import { imagePath } from "@/lib/image-path";
import type { BuildSubmission } from "@/lib/types";

export function AdminSpotlight() {
  const [submissions, setSubmissions] = useState<BuildSubmission[]>([]);
  const [error, setError] = useState("");
  const [featuredDate, setFeaturedDate] = useState("");
  const [note, setNote] = useState("");

  async function load() {
    const response = await fetch("/api/admin/spotlight");
    const data = (await response.json()) as { submissions?: BuildSubmission[]; error?: string };
    if (!response.ok) throw new Error(data.error || "Could not load build submissions.");
    setSubmissions(data.submissions ?? []);
  }

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load build submissions."));
  }, []);

  async function moderate(id: number, action: "approve" | "decline" | "unpublish" | "delete") {
    const response = await fetch(`/api/admin/spotlight/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, featuredDate, adminNote: note }),
    });
    const data = (await response.json()) as { submissions?: BuildSubmission[]; error?: string };
    if (!response.ok) {
      setError(data.error || "Could not update that build.");
      return;
    }
    setSubmissions(data.submissions ?? []);
  }

  return (
    <section className="mt-6">
      <h2 className="text-2xl font-extrabold">Build Spotlight</h2>
      <p className="mt-2 text-sm text-white/65">Review pending submissions. Nothing appears publicly until you approve and publish it.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label>
          <span className="field-label">Featured date</span>
          <input className="field" type="date" value={featuredDate} onChange={(event) => setFeaturedDate(event.target.value)} />
        </label>
        <label>
          <span className="field-label">Optional note</span>
          <input className="field" value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
      </div>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {submissions.length === 0 ? <p className="mt-4 text-sm text-white/65">No build submissions yet.</p> : null}
      <ul className="mt-4 space-y-4">
        {submissions.map((build) => (
          <li key={build.id} className="border border-white/10 bg-[#121212] p-4">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-accent-bright">{build.status}</p>
            <h3 className="mt-1 text-xl font-extrabold">
              {[build.year, build.make, build.model].filter(Boolean).join(" ")}
            </h3>
            <p className="text-sm text-white/70">
              {build.ownerName}
              {build.instagram ? ` · @${build.instagram}` : ""}
              {build.horsepower != null ? ` · ${build.horsepower} hp` : ""}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {build.photoIds.map((id) => (
                <img key={id} src={imagePath(id) ?? ""} alt="" className="aspect-square w-full object-cover" />
              ))}
            </div>
            <p className="mt-3 text-sm text-white/75">{build.buildStory}</p>
            <p className="mt-2 text-sm text-white/60">Engine: {build.engineMods}</p>
            <p className="text-sm text-white/60">Suspension: {build.suspension}</p>
            <p className="text-sm text-white/60">Wheels: {build.wheelsTires}</p>
            <p className="text-sm text-white/60">Future: {build.futurePlans}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" onClick={() => moderate(build.id, "approve")}>
                Approve & Publish
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => moderate(build.id, "decline")}>
                Decline
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => moderate(build.id, "unpublish")}>
                Unpublish
              </button>
              <button type="button" className="btn btn-danger" onClick={() => moderate(build.id, "delete")}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
