import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DirectMessagesInbox } from "@/components/DirectMessages";
import { getViewer } from "@/lib/identity";
import { listInbox } from "@/lib/lounge";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Direct Messages",
  description: "Private 1-on-1 messages between OTI members.",
  path: "/messages",
});

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const { user } = await getViewer();
  if (!user) redirect("/login?next=/messages");
  const params = await searchParams;
  const composeTo = typeof params.to === "string" ? params.to.trim().toLowerCase() : null;
  const threads = await listInbox(user.id);
  return (
    <div className="mx-auto max-w-5xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Community</p>
      <h1 className="text-4xl font-extrabold">Direct Messages</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/70">
        Private 1-on-1 conversations. You can turn off Direct Messages or block a member from Account → Settings.
      </p>
      <DirectMessagesInbox initialThreads={threads} composeTo={composeTo} />
    </div>
  );
}
