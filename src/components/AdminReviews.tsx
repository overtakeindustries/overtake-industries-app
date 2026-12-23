"use client";

import { useEffect, useState } from "react";
import type { ProductReview } from "@/lib/types";

export function AdminReviews() {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/admin/reviews");
    const data = (await response.json()) as { reviews?: ProductReview[]; error?: string };
    if (!response.ok) throw new Error(data.error || "Could not load reviews.");
    setReviews(data.reviews ?? []);
  }

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load reviews."));
  }, []);

  async function setStatus(id: number, status: "approved" | "hidden") {
    const response = await fetch(`/api/admin/reviews/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!response.ok) return;
    await load();
  }

  async function remove(id: number) {
    const response = await fetch(`/api/admin/reviews/${id}`, { method: "DELETE" });
    if (!response.ok) return;
    await load();
  }

  return (
    <section className="mt-6">
      <h2 className="text-2xl font-extrabold">Product reviews</h2>
      <p className="mt-2 text-sm text-white/65">Approve, hide, or delete customer reviews. Hidden reviews stay off product pages.</p>
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {reviews.length === 0 ? <p className="mt-4 text-sm text-white/65">No reviews yet.</p> : null}
      <ul className="mt-4 space-y-3">
        {reviews.map((review) => (
          <li key={review.id} className="border border-white/10 bg-[#121212] p-4">
            <p className="text-sm font-bold">
              {review.authorName} · {review.rating} / 5 · {review.status}
            </p>
            <p className="mt-1 text-xs uppercase tracking-[0.12em] text-white/45">{review.productHandle}</p>
            <p className="mt-2 text-sm text-white/75">{review.body}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setStatus(review.id, review.status === "hidden" ? "approved" : "hidden")}>
                {review.status === "hidden" ? "Approve" : "Hide"}
              </button>
              <button type="button" className="btn btn-danger" onClick={() => remove(review.id)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
