import Link from "next/link";

export function MessageMemberButton({
  username,
  loggedIn,
  canMessage,
  threadId,
  acceptsDms,
  blocked,
}: {
  username: string;
  loggedIn: boolean;
  canMessage: boolean;
  threadId: number | null;
  acceptsDms: boolean;
  blocked: boolean;
}) {
  if (!loggedIn) {
    return (
      <Link href={`/login?next=/community/${username}`} className="btn btn-ghost">
        Log in to message
      </Link>
    );
  }
  if (threadId) {
    return (
      <Link href={`/messages/${threadId}`} className="btn btn-primary">
        Message
      </Link>
    );
  }
  if (canMessage) {
    return (
      <Link href={`/messages?to=${encodeURIComponent(username)}`} className="btn btn-primary">
        Message
      </Link>
    );
  }
  if (blocked) return <p className="text-sm text-white/60">Direct Messages are blocked with this member.</p>;
  if (!acceptsDms) return <p className="text-sm text-white/60">This member is not accepting Direct Messages.</p>;
  return null;
}
