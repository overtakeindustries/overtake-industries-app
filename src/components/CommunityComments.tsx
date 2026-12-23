"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthorLine, ReportControl, SafeText } from "./CommunityBits";
import type { CommunityComment } from "@/lib/types";

export function CommunityComments({
  kind,
  username,
  spotlightId,
  initialComments,
  loggedIn,
  loginNext,
}: {
  kind: "garage" | "spotlight";
  username?: string;
  spotlightId?: number;
  initialComments: CommunityComment[];
  loggedIn: boolean;
  loginNext: string;
}) {
  const [comments, setComments] = useState(initialComments);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, username, spotlightId, body }),
      });
      const data = (await response.json()) as { comment?: CommunityComment; error?: string };
      if (!response.ok || !data.comment) {
        setError(data.error || "Could not save that comment.");
        return;
      }
      setComments((current) => [...current, data.comment as CommunityComment]);
      setBody("");
    } catch {
      setError("Could not save that comment.");
    } finally {
      setPending(false);
    }
  }

  async function remove(id: number) {
    const response = await fetch(`/api/comments/${id}`, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      setError(data.error || "Could not delete that comment.");
      return;
    }
    setComments((current) => current.filter((comment) => comment.id !== id));
  }

  return (
    <section className="mt-10">
      <h2 className="text-2xl font-extrabold">Comments</h2>
      {comments.length === 0 ? (
        <p className="mt-3 text-sm text-white/65">No comments yet. Signed-in members can leave the first one.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {comments.map((comment) => (
            <li key={comment.id} className="border border-white/10 bg-[#121212] p-4">
              <AuthorLine author={comment.author} createdAt={comment.createdAt} />
              <SafeText text={comment.body} />
              {comment.mine ? (
                <button type="button" className="mt-2 inline-flex min-h-11 items-center text-xs font-bold uppercase tracking-[0.12em] text-white/55 hover:text-danger" onClick={() => remove(comment.id)}>
                  Delete
                </button>
              ) : null}
              <ReportControl targetKind="comment" targetId={comment.id} loggedIn={loggedIn} />
            </li>
          ))}
        </ul>
      )}
      {loggedIn ? (
        <form
          className="mt-4 border border-white/10 bg-[#121212] p-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <label>
            <span className="field-label">Add a comment</span>
            <textarea className="field py-3" value={body} maxLength={1000} onChange={(event) => setBody(event.target.value)} required />
          </label>
          {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
          <button className="btn btn-primary mt-4" type="submit" disabled={pending}>
            {pending ? "Saving…" : "Post comment"}
          </button>
        </form>
      ) : (
        <p className="mt-4 text-sm text-white/70">
          <Link href={`/login?next=${encodeURIComponent(loginNext)}`} className="font-bold text-accent-bright">
            Log in
          </Link>{" "}
          or{" "}
          <Link href="/signup" className="font-bold text-accent-bright">
            join
          </Link>{" "}
          to comment.
        </p>
      )}
    </section>
  );
}
