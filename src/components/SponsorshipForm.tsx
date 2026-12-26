"use client";

import { useState } from "react";
import { SPONSORSHIP_TIERS } from "@/lib/sponsorships";

export function SponsorshipForm() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") || "").trim(),
      email: String(data.get("email") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      tier: String(data.get("tier") || ""),
      instagram: String(data.get("instagram") || "").trim(),
      tiktok: String(data.get("tiktok") || "").trim(),
      youtube: String(data.get("youtube") || "").trim(),
      location: String(data.get("location") || "").trim(),
      details: String(data.get("details") || "").trim(),
      pitch: String(data.get("pitch") || "").trim(),
      conductAgreed: data.get("conductAgreed") === "on",
      company: String(data.get("company") || ""),
    };
    if (payload.name.length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!payload.email.includes("@")) {
      setError("Enter a valid email.");
      return;
    }
    if (!payload.tier) {
      setError("Choose the tier you are applying for.");
      return;
    }
    if (!payload.instagram && !payload.tiktok && !payload.youtube) {
      setError("Enter at least one Instagram, TikTok, or YouTube handle.");
      return;
    }
    if (payload.location.length < 2) {
      setError("Enter your city or location.");
      return;
    }
    if (payload.details.length < 10) {
      setError("Describe the vehicle build or business.");
      return;
    }
    if (payload.pitch.length < 20) {
      setError("Tell us why you want to rep OTI and what you can deliver.");
      return;
    }
    if (!payload.conductAgreed) {
      setError("Confirm the OTI code of conduct before submitting.");
      return;
    }
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/sponsorships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "Could not save that sponsorship application.");
      form.reset();
      setNotice(result.message || "Application saved. OTI will review it and follow up by email.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not save that sponsorship application.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 grid gap-4">
      <label>
        <span className="field-label">Full name</span>
        <input className="field" name="name" autoComplete="name" required />
      </label>
      <label>
        <span className="field-label">Email</span>
        <input className="field" name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        <span className="field-label">Phone (optional)</span>
        <input className="field" name="phone" type="tel" autoComplete="tel" />
      </label>
      <label>
        <span className="field-label">Tier applying for</span>
        <select className="field" name="tier" required defaultValue="">
          <option value="" disabled>
            Choose a tier
          </option>
          {SPONSORSHIP_TIERS.map((tier) => (
            <option key={tier.id} value={tier.id}>
              {tier.label}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="grid gap-4 border border-white/10 p-4">
        <legend className="px-1 text-xs font-extrabold uppercase tracking-[0.14em] text-white/62">Social handles</legend>
        <p className="text-sm text-white/65">Enter at least one handle. Leave the others blank if you do not use them.</p>
        <label>
          <span className="field-label">Instagram</span>
          <input className="field" name="instagram" autoComplete="off" placeholder="@handle" />
        </label>
        <label>
          <span className="field-label">TikTok</span>
          <input className="field" name="tiktok" autoComplete="off" placeholder="@handle" />
        </label>
        <label>
          <span className="field-label">YouTube</span>
          <input className="field" name="youtube" autoComplete="off" placeholder="@handle" />
        </label>
      </fieldset>
      <label>
        <span className="field-label">City / location</span>
        <input className="field" name="location" autoComplete="address-level2" required />
      </label>
      <label>
        <span className="field-label">Vehicle build or business details</span>
        <textarea className="field min-h-28 py-3" name="details" required minLength={10} />
      </label>
      <label>
        <span className="field-label">Why you want to rep OTI / deliverables pitch</span>
        <textarea className="field min-h-36 py-3" name="pitch" required minLength={20} />
      </label>
      <label className="flex items-start gap-3 text-sm leading-relaxed text-white/80">
        <input className="mt-1" type="checkbox" name="conductAgreed" required />
        <span>
          I agree to OTI’s zero-tolerance code of conduct: no street takeovers, reckless driving, or burnouts at meets.
        </span>
      </label>
      <label className="hidden">
        Company
        <input name="company" tabIndex={-1} autoComplete="off" />
      </label>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="text-sm text-white/80" role="status">
          {notice}
        </p>
      ) : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Sending…" : "Submit application"}
      </button>
    </form>
  );
}
