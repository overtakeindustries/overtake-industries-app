"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReportControl, SafeText } from "./CommunityBits";
import { MemberAvatar } from "./MemberAvatar";
import { MemberEmblem } from "./MemberEmblem";
import { communityWhen } from "@/lib/format";
import { isFounderAuthor } from "@/lib/founder";
import type { DmInboxItem, DmThreadView } from "@/lib/types";

export function DirectMessagesInbox({
  initialThreads,
  composeTo,
}: {
  initialThreads: DmInboxItem[];
  composeTo: string | null;
}) {
  const router = useRouter();
  const [threads] = useState(initialThreads);
  const [username, setUsername] = useState(composeTo ?? "");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function startConversation(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, body }),
      });
      const data = (await response.json()) as { threadId?: number; error?: string };
      if (!response.ok || !data.threadId) {
        setError(data.error || "Could not send that message.");
        return;
      }
      router.push(`/messages/${data.threadId}`);
      router.refresh();
    } catch {
      setError("Could not send that message.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section>
        <h2 className="text-2xl font-extrabold">Inbox</h2>
        {threads.length === 0 ? (
          <p className="mt-3 text-sm text-white/65">No conversations yet. Message a member from their public garage, or start one here with their username.</p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10 border-y border-white/10">
            {threads.map((thread) => (
              <li key={thread.threadId}>
                <Link href={`/messages/${thread.threadId}`} className="flex min-h-12 items-start justify-between gap-3 py-4">
                  <div className="flex items-start gap-3">
                    <MemberAvatar
                      name={thread.other.displayName}
                      imageId={thread.other.avatarImageId}
                      founder={isFounderAuthor(thread.other)}
                      affiliationBadge={thread.other.affiliationBadge}
                      role={thread.other.role}
                      size="sm"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-extrabold">{thread.other.displayName}</p>
                        <MemberEmblem
                          isFounder={isFounderAuthor(thread.other)}
                          role={thread.other.role}
                          affiliationBadge={thread.other.affiliationBadge}
                          size="compact"
                        />
                      </div>
                      {thread.other.username ? <p className="text-sm text-white/55">@{thread.other.username}</p> : null}
                      <p className="mt-1 line-clamp-2 text-sm text-white/70">{thread.lastBody}</p>
                      <p className="mt-1 text-xs uppercase tracking-[0.12em] text-white/45">{communityWhen(thread.lastAt)}</p>
                    </div>
                  </div>
                  {thread.unreadCount > 0 ? (
                    <span className="bg-accent px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-white">
                      {thread.unreadCount} new
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="border border-white/10 bg-[#121212] p-4">
        <h2 className="text-2xl font-extrabold">New message</h2>
        <p className="mt-2 text-sm text-white/65">You can start a conversation with a member who has a public profile and accepts Direct Messages.</p>
        <form className="mt-4" onSubmit={startConversation}>
          <label>
            <span className="field-label">Username</span>
            <input className="field" value={username} onChange={(event) => setUsername(event.target.value)} required />
          </label>
          <label className="mt-3 block">
            <span className="field-label">Message</span>
            <textarea className="field py-3" value={body} maxLength={2000} onChange={(event) => setBody(event.target.value)} required />
          </label>
          {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
          <button className="btn btn-primary mt-4" type="submit" disabled={pending}>
            {pending ? "Sending…" : "Send message"}
          </button>
        </form>
      </section>
    </div>
  );
}

export function DirectMessageThread({ initial }: { initial: DmThreadView }) {
  const [thread, setThread] = useState(initial);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const title = useMemo(() => thread.other.displayName, [thread.other.displayName]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId: thread.threadId, body }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not send that message.");
        return;
      }
      const refreshed = await fetch(`/api/messages/${thread.threadId}`);
      const next = (await refreshed.json()) as DmThreadView & { error?: string };
      if (refreshed.ok) setThread(next);
      setBody("");
    } catch {
      setError("Could not send that message.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-6">
      <Link href="/messages" className="text-sm font-bold text-accent-bright">
        Back to inbox
      </Link>
      <h2 className="sr-only">{title}</h2>
      <ul className="mt-5 space-y-3">
        {thread.messages.map((message) => (
          <li key={message.id} className={`border p-4 ${message.mine ? "border-accent/40 bg-[#121212]" : "border-white/10 bg-[#121212]"}`}>
            <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-white/45">{message.mine ? "You" : thread.other.displayName}</p>
            <SafeText text={message.body} />
            <p className="mt-2 text-xs uppercase tracking-[0.12em] text-white/45">{communityWhen(message.createdAt)}</p>
          </li>
        ))}
      </ul>
      <ReportControl targetKind="dm_thread" targetId={thread.threadId} loggedIn />
      {thread.canSend ? (
        <form className="mt-5 border border-white/10 bg-[#121212] p-4" onSubmit={send}>
          <label>
            <span className="field-label">Reply</span>
            <textarea className="field py-3" value={body} maxLength={2000} onChange={(event) => setBody(event.target.value)} required />
          </label>
          {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
          <button className="btn btn-primary mt-4" type="submit" disabled={pending}>
            {pending ? "Sending…" : "Send"}
          </button>
        </form>
      ) : (
        <p className="mt-5 text-sm text-white/65">
          {thread.blocked ? "Direct Messages are blocked between these accounts." : "This conversation cannot accept new messages right now."}
        </p>
      )}
    </div>
  );
}
