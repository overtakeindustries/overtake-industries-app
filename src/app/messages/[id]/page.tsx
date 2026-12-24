import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { DirectMessageThread } from "@/components/DirectMessages";
import { FounderBadge } from "@/components/FounderBadge";
import { MemberAvatar } from "@/components/MemberAvatar";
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
        <div className="mt-3 flex items-center gap-3">
          <MemberAvatar
            name={thread.other.displayName}
            imageId={thread.other.avatarImageId}
            founder={thread.other.isFounder}
            size="md"
          />
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold sm:text-4xl">{thread.other.displayName}</h1>
            {thread.other.isFounder ? (
              <div className="mt-1">
                <FounderBadge size="compact" />
              </div>
            ) : null}
          </div>
        </div>
        <DirectMessageThread initial={thread} />
      </div>
    );
  } catch (error) {
    if (error instanceof StoreError && error.status === 404) notFound();
    throw error;
  }
}
