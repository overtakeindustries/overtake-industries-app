"use client";

import { useEffect, useState } from "react";
import { communityWhen } from "@/lib/format";
import type { CommunityReport, ModerationItem, MutedMember, NsfwFilterEvent } from "@/lib/types";

type Snapshot = {
  reports: CommunityReport[];
  recent: ModerationItem[];
  muted: MutedMember[];
  nsfwFlags: NsfwFilterEvent[];
};

const SURFACE_LABEL: Record<NsfwFilterEvent["surface"], string> = {
  lounge_post: "Lounge post",
  lounge_reply: "Lounge reply",
  comment: "Comment",
  dm: "Direct Message",
  profile: "Profile",
};

export function AdminModeration() {
  const [data, setData] = useState<Snapshot>({ reports: [], recent: [], muted: [], nsfwFlags: [] });
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  async function load() {
    const response = await fetch("/api/admin/moderation");
    const body = (await response.json()) as Snapshot & { error?: string };
    if (!response.ok) throw new Error(body.error || "Could not load community moderation.");
    setData({ reports: body.reports ?? [], recent: body.recent ?? [], muted: body.muted ?? [], nsfwFlags: body.nsfwFlags ?? [] });
  }

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load community moderation."));
  }, []);

  async function act(payload: Record<string, unknown>) {
    setError("");
    const response = await fetch("/api/admin/moderation", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json()) as Snapshot & { error?: string };
    if (!response.ok) {
      setError(body.error || "Could not update community moderation.");
      return;
    }
    setData({ reports: body.reports ?? [], recent: body.recent ?? [], muted: body.muted ?? [], nsfwFlags: body.nsfwFlags ?? [] });
  }

  return (
    <section className="mt-6 space-y-8">
      <div>
        <h2 className="text-2xl font-extrabold">Community moderation</h2>
        <p className="mt-2 text-sm text-white/65">Review reports, automatic NSFW filter flags, remove Lounge posts, replies, or comments, and mute accounts from posting, commenting, or messaging.</p>
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      </div>

      <div>
        <h3 className="text-xl font-extrabold">Automatic NSFW flags</h3>
        <p className="mt-2 text-sm text-white/65">These attempts were blocked before they published. Repeat flags stay listed so staff can mute the account.</p>
        {data.nsfwFlags.length === 0 ? <p className="mt-3 text-sm text-white/65">No automatic NSFW flags yet.</p> : null}
        <ul className="mt-4 space-y-3">
          {data.nsfwFlags.map((flag) => (
            <li key={flag.id} className="border border-white/10 bg-[#121212] p-4">
              <p className="text-sm font-bold">
                {flag.authorName}
                {flag.username ? ` · @${flag.username}` : ""} · {SURFACE_LABEL[flag.surface]} · {flag.status}
                {flag.muted ? " · muted" : ""}
              </p>
              <p className="mt-1 text-xs uppercase tracking-[0.12em] text-white/45">
                {flag.matchKind} · {flag.attemptCount} blocked {flag.attemptCount === 1 ? "attempt" : "attempts"} · {communityWhen(flag.createdAt)}
              </p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-white/75">{flag.snippet}</p>
              {flag.status === "open" ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-ghost" onClick={() => act({ action: flag.muted ? "unmute" : "mute", userId: flag.userId })}>
                    {flag.muted ? "Unmute" : "Mute"}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => act({ action: "resolve_nsfw", id: flag.id })}>
                    Resolve
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => act({ action: "dismiss_nsfw", id: flag.id })}>
                    Dismiss
                  </button>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-ghost" onClick={() => act({ action: flag.muted ? "unmute" : "mute", userId: flag.userId })}>
                    {flag.muted ? "Unmute" : "Mute"}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="text-xl font-extrabold">Reports</h3>
        {data.reports.length === 0 ? <p className="mt-3 text-sm text-white/65">No reports yet.</p> : null}
        <ul className="mt-4 space-y-3">
          {data.reports.map((report) => (
            <li key={report.id} className="border border-white/10 bg-[#121212] p-4">
              <p className="text-sm font-bold">
                {report.reporterName} · {report.targetKind.replace("_", " ")} · {report.status}
              </p>
              <p className="mt-1 text-xs uppercase tracking-[0.12em] text-white/45">
                {report.reason} · {communityWhen(report.createdAt)}
              </p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-white/75">{report.preview}</p>
              {report.details ? <p className="mt-2 text-sm text-white/65">{report.details}</p> : null}
              {report.status === "open" ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {report.targetKind === "lounge_post" ? (
                    <button type="button" className="btn btn-danger" onClick={() => act({ action: "remove_post", id: report.targetId })}>
                      Remove post
                    </button>
                  ) : null}
                  {report.targetKind === "lounge_reply" ? (
                    <button type="button" className="btn btn-danger" onClick={() => act({ action: "remove_reply", id: report.targetId })}>
                      Remove reply
                    </button>
                  ) : null}
                  {report.targetKind === "comment" ? (
                    <button type="button" className="btn btn-danger" onClick={() => act({ action: "remove_comment", id: report.targetId })}>
                      Remove comment
                    </button>
                  ) : null}
                  <button type="button" className="btn btn-ghost" onClick={() => act({ action: "resolve_report", id: report.id })}>
                    Resolve
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => act({ action: "dismiss_report", id: report.id })}>
                    Dismiss
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="text-xl font-extrabold">Recent posts and comments</h3>
        {data.recent.length === 0 ? <p className="mt-3 text-sm text-white/65">No Lounge posts or comments yet.</p> : null}
        <ul className="mt-4 space-y-3">
          {data.recent.map((item) => (
            <li key={`${item.kind}-${item.id}`} className="border border-white/10 bg-[#121212] p-4">
              <p className="text-sm font-bold">
                {item.authorName} · {item.kind.replace("_", " ")}
                {item.muted ? " · muted" : ""}
              </p>
              <p className="mt-1 text-xs uppercase tracking-[0.12em] text-white/45">{communityWhen(item.createdAt)}</p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-white/75">{item.body}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() =>
                    act({
                      action: item.kind === "lounge_post" ? "remove_post" : item.kind === "lounge_reply" ? "remove_reply" : "remove_comment",
                      id: item.id,
                    })
                  }
                >
                  Remove
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => act({ action: item.muted ? "unmute" : "mute", userId: item.authorId })}>
                  {item.muted ? "Unmute" : "Mute"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="text-xl font-extrabold">Muted accounts</h3>
        <form
          className="mt-3 flex flex-col gap-3 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            act({ action: "mute", query });
          }}
        >
          <input className="field" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Username or email" />
          <button className="btn btn-primary" type="submit">
            Mute member
          </button>
        </form>
        {data.muted.length === 0 ? <p className="mt-3 text-sm text-white/65">No muted accounts.</p> : null}
        <ul className="mt-4 space-y-3">
          {data.muted.map((member) => (
            <li key={member.userId} className="flex flex-wrap items-center justify-between gap-3 border border-white/10 bg-[#121212] p-4">
              <div>
                <p className="font-bold">{member.displayName}</p>
                <p className="text-sm text-white/55">
                  {member.username ? `@${member.username} · ` : ""}
                  {member.email}
                </p>
              </div>
              <button type="button" className="btn btn-ghost" onClick={() => act({ action: "unmute", userId: member.userId })}>
                Unmute
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
