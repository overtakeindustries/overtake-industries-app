"use client";

import { useState } from "react";
import { PhotoPicker } from "./PhotoPicker";

export function SpotlightSubmitForm() {
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <form
      className="mt-6 grid gap-3 border border-white/10 bg-[#121212] p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError("");
        setNotice("");
        const form = new FormData(event.currentTarget);
        try {
          const response = await fetch("/api/spotlight", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ownerName: form.get("ownerName"),
              instagram: form.get("instagram"),
              year: form.get("year"),
              make: form.get("make"),
              model: form.get("model"),
              horsepower: form.get("horsepower"),
              engineMods: form.get("engineMods"),
              suspension: form.get("suspension"),
              wheelsTires: form.get("wheelsTires"),
              buildStory: form.get("buildStory"),
              futurePlans: form.get("futurePlans"),
              photos,
              publishingPermission: form.get("publishingPermission") === "on",
            }),
          });
          const data = (await response.json()) as { error?: string; login?: boolean };
          if (response.status === 401) {
            window.location.href = "/login?next=/spotlight/submit";
            return;
          }
          if (!response.ok) throw new Error(data.error || "Could not submit that build.");
          setNotice("Build submitted. It stays private until OTI reviews and approves it.");
          setPhotos([]);
          event.currentTarget.reset();
        } catch (submitError) {
          setError(submitError instanceof Error ? submitError.message : "Could not submit that build.");
        } finally {
          setPending(false);
        }
      }}
    >
      <label>
        <span className="field-label">Owner name or username</span>
        <input className="field" name="ownerName" required />
      </label>
      <label>
        <span className="field-label">Instagram handle</span>
        <input className="field" name="instagram" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className="field-label">Year</span>
          <input className="field" name="year" required />
        </label>
        <label>
          <span className="field-label">Horsepower</span>
          <input className="field" name="horsepower" />
        </label>
        <label>
          <span className="field-label">Make</span>
          <input className="field" name="make" required />
        </label>
        <label>
          <span className="field-label">Model</span>
          <input className="field" name="model" required />
        </label>
      </div>
      <label>
        <span className="field-label">Engine modifications</span>
        <textarea className="field py-3" name="engineMods" required />
      </label>
      <label>
        <span className="field-label">Suspension setup</span>
        <textarea className="field py-3" name="suspension" required />
      </label>
      <label>
        <span className="field-label">Wheel and tire specifications</span>
        <textarea className="field py-3" name="wheelsTires" required />
      </label>
      <label>
        <span className="field-label">Personal build story</span>
        <textarea className="field min-h-32 py-3" name="buildStory" required />
      </label>
      <label>
        <span className="field-label">Future modification plans</span>
        <textarea className="field py-3" name="futurePlans" required />
      </label>
      <div>
        <span className="field-label">Vehicle photographs (up to 5)</span>
        <PhotoPicker
          label="Add photos"
          multiple
          onPicked={(picked) => setPhotos((current) => [...current, ...picked].slice(0, 5))}
        />
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {photos.map((photo) => (
            <img key={photo.slice(0, 40)} src={photo} alt="" className="aspect-square w-full object-cover" />
          ))}
        </div>
      </div>
      <label className="flex items-start gap-3 text-sm text-white/80">
        <input className="mt-1" type="checkbox" name="publishingPermission" required />
        I give Overtake Industries permission to publish these photos and build details if this submission is approved.
      </label>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {notice ? <p className="text-sm text-white/80">{notice}</p> : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Submitting…" : "Submit Your Build"}
      </button>
    </form>
  );
}
