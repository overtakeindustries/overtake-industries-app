"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/demo";
import { safeNext } from "@/lib/validate";

export function AuthForm({ mode, nextPath }: { mode: "login" | "signup"; nextPath?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const destination = safeNext(nextPath);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      const response = await fetch(mode === "login" ? "/api/auth/login" : "/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not continue. Try again.");
        return;
      }
      router.push(destination);
      router.refresh();
    } catch {
      setError("Could not reach the app. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {mode === "signup" ? (
        <label className="block">
          <span className="field-label">Name</span>
          <input className="field" name="name" autoComplete="name" required />
        </label>
      ) : null}
      <label className="block">
        <span className="field-label">Email</span>
        <input className="field" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label className="block">
        <span className="field-label">Password</span>
        <input
          className="field"
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          minLength={mode === "signup" ? 8 : undefined}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      {mode === "signup" ? <p className="text-sm text-white/55">At least 8 characters. This account is for the app, separate from the live Shopify shop.</p> : null}
      {error ? <p className="text-sm text-accent" role="alert">{error}</p> : null}
      <button className="btn btn-primary btn-full" type="submit" disabled={pending}>
        {pending ? "Working…" : mode === "login" ? "Log in" : "Create account"}
      </button>
      {mode === "login" ? (
        <div className="border border-white/15 p-3 text-sm">
          <p className="font-extrabold">Sample shopper</p>
          <p className="mt-1 text-white/70">A practice account so you can click through. Not a real customer.</p>
          <p className="mt-2">{DEMO_EMAIL}</p>
          <p>Password: {DEMO_PASSWORD}</p>
          <button
            type="button"
            className="mt-3 text-sm font-extrabold uppercase tracking-[0.12em] text-accent"
            onClick={() => {
              setEmail(DEMO_EMAIL);
              setPassword(DEMO_PASSWORD);
            }}
          >
            Fill sample login
          </button>
        </div>
      ) : null}
      <p className="text-sm text-white/70">
        {mode === "login" ? (
          <>Need an account? <Link href={`/signup?next=${encodeURIComponent(destination)}`} className="font-bold text-white">Sign up</Link></>
        ) : (
          <>Already have one? <Link href={`/login?next=${encodeURIComponent(destination)}`} className="font-bold text-white">Log in</Link></>
        )}
      </p>
    </form>
  );
}
