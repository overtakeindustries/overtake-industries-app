"use client";

import { useState } from "react";

export function VendorApplyForm({ eventId }: { eventId: number }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/vendor-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          name: form.get("name"),
          email: form.get("email"),
          businessName: form.get("businessName"),
          phone: form.get("phone"),
          details: form.get("details"),
          companyWebsite: form.get("companyWebsite"),
        }),
      });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) throw new Error(data.error || "Could not send that application.");
      event.currentTarget.reset();
      setNotice(data.message || "Vendor application saved.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not send that application.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 border border-white/10 bg-[#121212] p-4">
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/45">Vendors</p>
      <h2 className="mt-1 text-2xl font-extrabold">Apply as Vendor</h2>
      <p className="mt-2 text-sm text-white/70">Tell us what you want to bring. OTI reviews every application before confirming a booth.</p>
      <div className="mt-4 grid gap-3">
        <label>
          <span className="field-label">Name</span>
          <input className="field" name="name" required />
        </label>
        <label>
          <span className="field-label">Email</span>
          <input className="field" name="email" type="email" required />
        </label>
        <label>
          <span className="field-label">Business or booth name</span>
          <input className="field" name="businessName" required />
        </label>
        <label>
          <span className="field-label">Phone</span>
          <input className="field" name="phone" />
        </label>
        <label>
          <span className="field-label">What will you vend?</span>
          <textarea className="field min-h-28 py-3" name="details" required />
        </label>
        <label className="hidden">
          Company website
          <input name="companyWebsite" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-white/80">{notice}</p> : null}
      <button className="btn btn-primary mt-4" type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send application"}
      </button>
    </form>
  );
}
