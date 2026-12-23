import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DirectMessageThread } from "@/components/DirectMessages";
import { getViewer } from "@/lib/identity";
import { getThread } from "@/lib/lounge";
import { pageMetadata } from "@/lib/seo";
import { parseId } from "@/lib/validate";
import { StoreError } from "@/lib/db";

export const metadata: Metadata = pageMetadata({
  title: "Conversation",
  description: "A private Direct Message conversation.",
  path: "/messages",
});

export default async function MessageThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await getViewer();
  if (!user) redirect("/login?next=/messages");
  const id = parseId((await params).id);
  if (!id) notFound();
  try {
    const thread = await getThread(user.id, id);
    return (
      <div className="mx-auto max-w-3xl px-5 py-8">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">Direct Messages</p>
        <h1 className="text-4xl font-extrabold">{thread.other.displayName}</h1>
        <DirectMessageThread initial={thread} />
      </div>
    );
  } catch (error) {
    if (error instanceof StoreError && error.status === 404) notFound();
    throw error;
  }
}
