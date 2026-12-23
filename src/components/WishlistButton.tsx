"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function WishlistButton({
  handle,
  productId,
  name,
  image,
  saved,
  loggedIn,
  compact = false,
}: {
  handle: string;
  productId: string;
  name: string;
  image: string;
  saved: boolean;
  loggedIn: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [on, setOn] = useState(saved);
  const [pending, setPending] = useState(false);
  const [prompt, setPrompt] = useState(false);

  async function toggle() {
    if (!loggedIn) {
      setPrompt(true);
      return;
    }
    setPending(true);
    try {
      const response = await fetch(on ? `/api/wishlist?handle=${encodeURIComponent(handle)}` : "/api/wishlist", {
        method: on ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: on ? undefined : JSON.stringify({ handle, productId, name, image }),
      });
      if (response.status === 401) {
        setPrompt(true);
        return;
      }
      if (!response.ok) return;
      setOn(!on);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={compact ? "" : "mt-4"}>
      <button
        type="button"
        className={`inline-flex items-center justify-center border border-white/20 bg-ink/80 ${compact ? "h-10 w-10" : "btn btn-ghost"}`}
        aria-pressed={on}
        aria-label={on ? `Remove ${name} from saved merchandise` : `Save ${name}`}
        disabled={pending}
        onClick={toggle}
      >
        <span aria-hidden="true" className={on ? "text-accent-bright" : "text-white"}>
          {on ? "♥" : "♡"}
        </span>
        {compact ? null : <span className="ml-2">{on ? "Saved" : "Save"}</span>}
      </button>
      {prompt ? (
        <p className={`text-sm text-white/70 ${compact ? "absolute right-0 top-11 w-44 border border-white/10 bg-ink p-2" : "mt-2"}`}>
          <Link href={`/login?next=/shop/${encodeURIComponent(handle)}`} className="font-bold text-accent-bright">
            Log in
          </Link>{" "}
          to save merchandise.
        </p>
      ) : null}
    </div>
  );
}
