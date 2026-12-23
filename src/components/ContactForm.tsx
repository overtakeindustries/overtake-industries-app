"use client";

import { useState } from "react";
import { CONTACT_CATEGORIES } from "@/lib/contact";

export function ContactForm() {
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
      category: String(data.get("category") || ""),
      message: String(data.get("message") || "").trim(),
      company: String(data.get("company") || ""),
    };
    if (payload.name.length < 2) {
      setError("Enter your name.");
      return;
    }
    if (!payload.email.includes("@")) {
      setError("Enter a valid email.");
      return;
    }
    if (!payload.category) {
      setError("Choose an inquiry category.");
      return;
    }
    if (payload.message.length < 10) {
      setError("Write a message of at least 10 characters.");
      return;
    }
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "Could not send that message.");
      form.reset();
      setNotice(result.message || "Thanks. Your message is saved and the OTI team will follow up by email.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not send that message.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 grid gap-4">
      <label>
        <span className="field-label">Name</span>
        <input className="field" name="name" autoComplete="name" required />
      </label>
      <label>
        <span className="field-label">Email</span>
        <input className="field" name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        <span className="field-label">Inquiry category</span>
        <select className="field" name="category" required defaultValue="">
          <option value="" disabled>
            Choose a category
          </option>
          {CONTACT_CATEGORIES.map((category) => (
            <option key={category.id} value={category.id}>
              {category.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="field-label">Message</span>
        <textarea className="field min-h-36 py-3" name="message" required minLength={10} />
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
        {pending ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
