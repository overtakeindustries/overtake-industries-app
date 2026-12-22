import Link from "next/link";

export default function Forbidden() {
  return (
    <div className="mx-auto max-w-md px-5 py-16">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-accent-bright">403</p>
      <h1 className="mt-2 text-4xl font-extrabold">Admin access required</h1>
      <p className="mt-3 text-sm leading-relaxed text-white/70">
        This events manager is only for Overtake Industries admin accounts.
      </p>
      <Link href="/account" className="btn btn-primary mt-6">Back to account</Link>
    </div>
  );
}
