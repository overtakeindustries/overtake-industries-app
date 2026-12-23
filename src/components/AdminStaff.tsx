"use client";

import { useEffect, useState } from "react";
import type { StaffAccount } from "@/lib/types";

export function AdminStaff() {
  const [staff, setStaff] = useState<StaffAccount[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "editor">("editor");
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/admin/staff");
    const data = (await response.json()) as { staff?: StaffAccount[]; error?: string };
    if (!response.ok) throw new Error(data.error || "Could not load staff accounts.");
    setStaff(data.staff ?? []);
  }

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load staff accounts."));
  }, []);

  return (
    <section className="mt-6">
      <h2 className="text-2xl font-extrabold">Staff accounts</h2>
      <p className="mt-2 text-sm text-white/65">
        Owner can manage events, customers, staff, and settings. Admin can run the dashboard except staff and settings. Editor can moderate Spotlight, Media, and homepage copy.
      </p>
      <form
        className="mt-4 grid gap-3 border border-white/10 bg-[#121212] p-4 sm:grid-cols-[1fr_auto_auto]"
        onSubmit={async (event) => {
          event.preventDefault();
          const response = await fetch("/api/admin/staff", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, role }),
          });
          const data = (await response.json()) as { staff?: StaffAccount[]; error?: string };
          if (!response.ok) {
            setError(data.error || "Could not save that staff role.");
            return;
          }
          setStaff(data.staff ?? []);
          setEmail("");
        }}
      >
        <input className="field" type="email" placeholder="Staff email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <select className="field" value={role} onChange={(event) => setRole(event.target.value as "admin" | "editor")}>
          <option value="editor">Editor</option>
          <option value="admin">Admin</option>
        </select>
        <button className="btn btn-primary" type="submit">
          Add staff
        </button>
      </form>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
        {staff.map((entry) => (
          <li key={entry.userId} className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="font-bold">{entry.name}</p>
              <p className="text-sm text-white/60">
                {entry.email} · {entry.role}
              </p>
            </div>
            {entry.role !== "owner" ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={async () => {
                  const response = await fetch(`/api/admin/staff?userId=${entry.userId}`, { method: "DELETE" });
                  const data = (await response.json()) as { staff?: StaffAccount[]; error?: string };
                  if (!response.ok) setError(data.error || "Could not remove that staff role.");
                  else setStaff(data.staff ?? []);
                }}
              >
                Remove
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
