"use client";

import { useState } from "react";
import Link from "next/link";
import { MemberAvatar } from "./MemberAvatar";
import { MemberEmblem } from "./MemberEmblem";
import { communityWhen } from "@/lib/format";
import { isFounderAuthor } from "@/lib/founder";
import type { CommunityAuthor } from "@/lib/types";

export function RoleBadge({
  role,
  isFounder,
  affiliationBadge,
}: {
  role: CommunityAuthor["role"];
  isFounder?: boolean;
  affiliationBadge?: CommunityAuthor["affiliationBadge"];
}) {
  return <MemberEmblem isFounder={isFounder} role={role} affiliationBadge={affiliationBadge} size="compact" />;
}

export function AuthorLine({ author, createdAt }: { author: CommunityAuthor; createdAt: string }) {
  const founder = isFounderAuthor(author);
  const name = author.profilePublic && author.username ? (
    <Link href={`/community/${author.username}`} className="font-extrabold hover:text-accent-bright">
      {author.displayName}
    </Link>
  ) : (
    <span className="font-extrabold">{author.displayName}</span>
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <MemberAvatar
        name={author.displayName}
        imageId={author.avatarImageId}
        founder={founder}
        affiliationBadge={author.affiliationBadge}
        role={author.role}
        size="sm"
      />
      {name}
      {author.profilePublic && author.username ? <span className="text-sm text-white/55">@{author.username}</span> : null}
      <RoleBadge role={author.role} isFounder={founder} affiliationBadge={author.affiliationBadge} />
      <time className="text-xs uppercase tracking-[0.12em] text-white/45" dateTime={createdAt}>
        {communityWhen(createdAt)}
      </time>
    </div>
  );
}

export function SafeText({ text }: { text: string }) {
  return <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-white/80">{text}</p>;
}

export function ReportControl({
  targetKind,
  targetId,
  loggedIn,
}: {
  targetKind: "lounge_post" | "lounge_reply" | "comment" | "dm_thread";
  targetId: number;
  loggedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  if (!loggedIn) return null;

  async function submit() {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetKind, targetId, reason, details }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not send that report.");
        return;
      }
      setNotice("Report sent to OTI staff.");
      setOpen(false);
      setDetails("");
    } catch {
      setError("Could not send that report.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-3">
      <button type="button" className="inline-flex min-h-11 items-center text-xs font-bold uppercase tracking-[0.12em] text-white/55 hover:text-accent-bright" onClick={() => setOpen((value) => !value)}>
        Report
      </button>
      {notice ? <p className="mt-2 text-sm text-white/70">{notice}</p> : null}
      {open ? (
        <form
          className="mt-3 border border-white/10 p-3"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <label>
            <span className="field-label">Reason</span>
            <select className="field" value={reason} onChange={(event) => setReason(event.target.value)}>
              <option value="spam">Spam</option>
              <option value="harassment">Harassment</option>
              <option value="hate">Hate</option>
              <option value="safety">Safety</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label className="mt-3 block">
            <span className="field-label">Details (optional)</span>
            <textarea className="field py-3" value={details} maxLength={500} onChange={(event) => setDetails(event.target.value)} />
          </label>
          {error ? <p className="mt-2 text-sm text-danger">{error}</p> : null}
          <button className="btn btn-ghost mt-3" type="submit" disabled={pending}>
            {pending ? "Sending…" : "Send report"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
