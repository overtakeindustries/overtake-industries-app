"use client";

import { useEffect, useState } from "react";
import type { AnalyticsSettings, FeatureFlag } from "@/lib/types";

export function AdminSettings() {
  const [analytics, setAnalytics] = useState<AnalyticsSettings>({ gaMeasurementId: "", gaEnabled: false, metaPixelId: "", metaEnabled: false });
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const response = await fetch("/api/admin/settings");
    const data = (await response.json()) as { analytics?: AnalyticsSettings; flags?: FeatureFlag[]; error?: string };
    if (!response.ok) throw new Error(data.error || "Could not load settings.");
    if (data.analytics) setAnalytics(data.analytics);
    setFlags(data.flags ?? []);
  }

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load settings."));
  }, []);

  return (
    <section className="mt-6 space-y-6">
      <form
        className="border border-white/10 bg-[#121212] p-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const response = await fetch("/api/admin/settings", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(analytics),
          });
          const data = (await response.json()) as { analytics?: AnalyticsSettings; flags?: FeatureFlag[]; error?: string };
          if (!response.ok) {
            setError(data.error || "Could not save analytics settings.");
            return;
          }
          if (data.analytics) setAnalytics(data.analytics);
          setNotice("Analytics settings saved. Tracking stays off until an ID is entered and enabled.");
        }}
      >
        <h2 className="text-2xl font-extrabold">Analytics</h2>
        <p className="mt-2 text-sm text-white/65">Optional Google Analytics and Meta Pixel stay inactive until you enter an ID and enable them. Do Not Track is respected.</p>
        <label className="mt-4 block">
          <span className="field-label">Google Analytics Measurement ID</span>
          <input className="field" value={analytics.gaMeasurementId} onChange={(event) => setAnalytics({ ...analytics, gaMeasurementId: event.target.value })} placeholder="G-XXXXXXXX" />
        </label>
        <label className="mt-3 flex items-center gap-3 text-sm">
          <input type="checkbox" checked={analytics.gaEnabled} onChange={(event) => setAnalytics({ ...analytics, gaEnabled: event.target.checked })} />
          Enable Google Analytics
        </label>
        <label className="mt-4 block">
          <span className="field-label">Meta Pixel ID</span>
          <input className="field" value={analytics.metaPixelId} onChange={(event) => setAnalytics({ ...analytics, metaPixelId: event.target.value })} />
        </label>
        <label className="mt-3 flex items-center gap-3 text-sm">
          <input type="checkbox" checked={analytics.metaEnabled} onChange={(event) => setAnalytics({ ...analytics, metaEnabled: event.target.checked })} />
          Enable Meta Pixel
        </label>
        <button className="btn btn-primary mt-4" type="submit">
          Save analytics
        </button>
      </form>

      <div className="border border-white/10 bg-[#121212] p-4">
        <h2 className="text-2xl font-extrabold">Future divisions</h2>
        <p className="mt-2 text-sm text-white/65">These stay hidden from the public site until you turn a flag on. Leave them off until the division is ready.</p>
        <ul className="mt-4 space-y-3">
          {flags.map((flag) => (
            <li key={flag.key} className="flex items-center justify-between gap-3">
              <span>{flag.label}</span>
              <button
                type="button"
                className={`pill ${flag.enabled ? "pill-on" : ""}`}
                onClick={async () => {
                  const response = await fetch("/api/admin/settings", {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ flag: { key: flag.key, enabled: !flag.enabled } }),
                  });
                  const data = (await response.json()) as { flags?: FeatureFlag[]; error?: string };
                  if (!response.ok) setError(data.error || "Could not update that flag.");
                  else setFlags(data.flags ?? []);
                }}
              >
                {flag.enabled ? "On" : "Off"}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {notice ? <p className="text-sm text-white/80">{notice}</p> : null}
    </section>
  );
}
