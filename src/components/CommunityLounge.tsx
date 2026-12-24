"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthorLine, ReportControl, SafeText } from "./CommunityBits";
import { PhotoPicker } from "./PhotoPicker";
import { imagePath } from "@/lib/image-path";
import type { LoungeFeed, LoungePost } from "@/lib/types";

export function CommunityLounge({
  initialFeed,
  loggedIn,
}: {
  initialFeed: LoungeFeed;
  loggedIn: boolean;
}) {
  const [posts, setPosts] = useState(initialFeed.posts);
  const [nextBefore, setNextBefore] = useState(initialFeed.nextBefore);
  const [body, setBody] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [replyErrors, setReplyErrors] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  async function publish() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/lounge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, image }),
      });
      const data = (await response.json()) as { post?: LoungePost; error?: string };
      if (!response.ok || !data.post) {
        setError(data.error || "Could not publish that post.");
        return;
      }
      setPosts((current) => [data.post as LoungePost, ...current]);
      setBody("");
      setImage(null);
    } catch {
      setError("Could not publish that post.");
    } finally {
      setPending(false);
    }
  }

  async function reply(postId: number) {
    const text = (replyDrafts[postId] || "").trim();
    if (!text) return;
    setError("");
    setReplyErrors((current) => ({ ...current, [postId]: "" }));
    const response = await fetch(`/api/lounge/${postId}/replies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: text }),
    });
    const data = (await response.json()) as { reply?: LoungePost["replies"][number]; error?: string };
    if (!response.ok || !data.reply) {
      setReplyErrors((current) => ({ ...current, [postId]: data.error || "Could not save that reply." }));
      return;
    }
    setPosts((current) => current.map((post) => (post.id === postId ? { ...post, replies: [...post.replies, data.reply!] } : post)));
    setReplyDrafts((current) => ({ ...current, [postId]: "" }));
    setReplyErrors((current) => ({ ...current, [postId]: "" }));
  }

  async function removePost(postId: number) {
    const response = await fetch(`/api/lounge/${postId}`, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      setError(data.error || "Could not delete that post.");
      return;
    }
    setPosts((current) => current.filter((post) => post.id !== postId));
  }

  async function removeReply(postId: number, replyId: number) {
    const response = await fetch(`/api/lounge/replies/${replyId}`, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      setError(data.error || "Could not delete that reply.");
      return;
    }
    setPosts((current) =>
      current.map((post) => (post.id === postId ? { ...post, replies: post.replies.filter((entry) => entry.id !== replyId) } : post)),
    );
  }

  async function loadMore() {
    if (!nextBefore) return;
    setLoadingMore(true);
    try {
      const response = await fetch(`/api/lounge?before=${nextBefore}`);
      const data = (await response.json()) as LoungeFeed & { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not load more posts.");
        return;
      }
      setPosts((current) => [...current, ...data.posts]);
      setNextBefore(data.nextBefore);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <section className="mt-12" id="lounge">
      <h2 className="text-3xl font-extrabold">Community Lounge</h2>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70">
        Talk builds, meets, and the scene. Keep it respectful and free of NSFW content. OTI staff can review reports and remove posts that break the{" "}
        <Link href="/community-guidelines" className="font-bold text-accent-bright">
          Community Guidelines
        </Link>
        .
      </p>

      {loggedIn ? (
        <form
          className="mt-5 border border-white/10 bg-[#121212] p-4"
          onSubmit={(event) => {
            event.preventDefault();
            publish();
          }}
        >
          <label>
            <span className="field-label">New post</span>
            <textarea className="field py-3" value={body} maxLength={2000} onChange={(event) => setBody(event.target.value)} required />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <PhotoPicker
              label={image ? "Replace photo" : "Add a photo"}
              onPicked={(photos) => setImage(photos[0] ?? null)}
            />
            {image ? (
              <button type="button" className="text-sm font-bold text-white/70" onClick={() => setImage(null)}>
                Remove photo
              </button>
            ) : null}
          </div>
          {image ? <img src={image} alt="" className="mt-3 max-h-64 w-full object-cover" /> : null}
          {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
          <button className="btn btn-primary mt-4" type="submit" disabled={pending}>
            {pending ? "Publishing…" : "Publish post"}
          </button>
        </form>
      ) : (
        <div className="mt-5 border border-white/10 bg-[#121212] p-5">
          <p className="text-sm leading-relaxed text-white/75">Sign in or join the OTI community to post and reply in the Lounge.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/login?next=/community" className="btn btn-primary">
              Log in
            </Link>
            <Link href="/signup" className="btn btn-ghost">
              Join
            </Link>
          </div>
        </div>
      )}

      {posts.length === 0 ? (
        <div className="mt-6 border border-white/10 bg-[#121212] p-5">
          <p className="text-lg font-extrabold">The Lounge is open.</p>
          <p className="mt-2 text-sm leading-relaxed text-white/70">
            No posts yet. When members start sharing builds, meet plans, and shop talk, they will show up here.
          </p>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {posts.map((post) => (
            <li key={post.id} className="border border-white/10 bg-[#121212] p-4">
              <AuthorLine author={post.author} createdAt={post.createdAt} />
              <SafeText text={post.body} />
              {post.imageId ? <img src={imagePath(post.imageId) ?? ""} alt="" className="mt-3 max-h-96 w-full object-cover" /> : null}
              <div className="mt-3 flex flex-wrap gap-3">
                {post.mine ? (
                  <button type="button" className="inline-flex min-h-11 items-center text-xs font-bold uppercase tracking-[0.12em] text-white/55 hover:text-danger" onClick={() => removePost(post.id)}>
                    Delete
                  </button>
                ) : null}
              </div>
              <ReportControl targetKind="lounge_post" targetId={post.id} loggedIn={loggedIn} />
              {post.replies.length > 0 ? (
                <ul className="mt-4 space-y-3 border-t border-white/10 pt-4">
                  {post.replies.map((entry) => (
                    <li key={entry.id} className="border border-white/10 p-3">
                      <AuthorLine author={entry.author} createdAt={entry.createdAt} />
                      <SafeText text={entry.body} />
                      {entry.mine ? (
                        <button
                          type="button"
                          className="mt-2 inline-flex min-h-11 items-center text-xs font-bold uppercase tracking-[0.12em] text-white/55 hover:text-danger"
                          onClick={() => removeReply(post.id, entry.id)}
                        >
                          Delete
                        </button>
                      ) : null}
                      <ReportControl targetKind="lounge_reply" targetId={entry.id} loggedIn={loggedIn} />
                    </li>
                  ))}
                </ul>
              ) : null}
              {loggedIn ? (
                <form
                  className="mt-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    reply(post.id);
                  }}
                >
                  <label>
                    <span className="field-label">Reply</span>
                    <textarea
                      className="field py-3"
                      value={replyDrafts[post.id] ?? ""}
                      maxLength={1000}
                      onChange={(event) => setReplyDrafts((current) => ({ ...current, [post.id]: event.target.value }))}
                    />
                  </label>
                  {replyErrors[post.id] ? <p className="mt-3 text-sm text-danger">{replyErrors[post.id]}</p> : null}
                  <button className="btn btn-ghost mt-3" type="submit">
                    Reply
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {nextBefore ? (
        <button className="btn btn-ghost mt-5" type="button" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? "Loading…" : "Load more"}
        </button>
      ) : null}
      {error && !loggedIn ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
    </section>
  );
}
