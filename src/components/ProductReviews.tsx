"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ProductReview } from "@/lib/types";

export function ProductReviews({
  handle,
  productId,
  reviews,
  loggedIn,
}: {
  handle: string;
  productId: string;
  reviews: ProductReview[];
  loggedIn: boolean;
}) {
  const router = useRouter();
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0;

  async function submit() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle, productId, rating, body }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not save that review.");
        return;
      }
      setBody("");
      router.refresh();
    } catch {
      setError("Could not save that review.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mt-10 border-t border-white/10 pt-6">
      <h2 className="text-xs font-extrabold uppercase tracking-[0.16em] text-white/45">Customer reviews</h2>
      {reviews.length === 0 ? (
        <p className="mt-3 text-sm text-white/70">No reviews yet. Signed-in customers can leave the first one after they try the gear.</p>
      ) : (
        <div className="mt-3">
          <p className="text-sm text-white/70">
            {average.toFixed(1)} / 5 · {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
          </p>
          <ul className="mt-4 space-y-4">
            {reviews.map((review) => (
              <li key={review.id} className="border border-white/10 p-4">
                <p className="text-sm font-bold">
                  {review.authorName} · {review.rating} / 5
                </p>
                <p className="mt-2 text-sm leading-relaxed text-white/75">{review.body}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {loggedIn ? (
        <form
          className="mt-5 border border-white/10 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <p className="font-bold">Write a review</p>
          <label className="mt-3 block">
            <span className="field-label">Rating</span>
            <select className="field" value={rating} onChange={(event) => setRating(Number(event.target.value))}>
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>
                  {value} {value === 1 ? "star" : "stars"}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block">
            <span className="field-label">Review</span>
            <textarea className="field" value={body} onChange={(event) => setBody(event.target.value)} required minLength={8} maxLength={1200} />
          </label>
          {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
          <button type="submit" className="btn btn-primary mt-4" disabled={pending}>
            {pending ? "Saving…" : "Submit review"}
          </button>
        </form>
      ) : (
        <p className="mt-4 text-sm text-white/70">
          <Link href={`/login?next=/shop/${encodeURIComponent(handle)}`} className="font-bold text-accent-bright">
            Log in
          </Link>{" "}
          to leave a review.
        </p>
      )}
    </section>
  );
}
