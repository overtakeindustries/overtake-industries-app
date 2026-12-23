"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { safeNext } from "@/lib/validate";

export function AuthForm({ mode, nextPath }: { mode: "login" | "signup"; nextPath?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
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
      const data = (await response.json()) as { error?: string; twoFactorRequired?: boolean; challenge?: string };
      if (!response.ok) {
        setError(data.error || "Could not continue. Try again.");
        return;
      }
      if (data.twoFactorRequired && data.challenge) {
        setChallenge(data.challenge);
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

  async function submitCode(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/auth/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challenge, code }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not verify that code.");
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

  if (challenge) {
    return (
      <form onSubmit={submitCode} className="space-y-4">
        <p className="text-sm text-white/70">Enter the 6-digit authenticator code, or a recovery code, to finish admin login.</p>
        <label className="block">
          <span className="field-label">Authenticator or recovery code</span>
          <input className="field" value={code} onChange={(event) => setCode(event.target.value)} autoComplete="one-time-code" required />
        </label>
        {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
        <button className="btn btn-primary btn-full" type="submit" disabled={pending}>
          {pending ? "Checking…" : "Verify and log in"}
        </button>
      </form>
    );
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
        <input className="field" name="email" type="email" autoComplete="email" required />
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
        />
      </label>
      {mode === "signup" ? <p className="text-sm text-white/55">At least 8 characters. This account is for the app, separate from the live Shopify shop.</p> : null}
      {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
      <button className="btn btn-primary btn-full" type="submit" disabled={pending}>
        {pending ? "Working…" : mode === "login" ? "Log in" : "Create account"}
      </button>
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
