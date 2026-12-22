import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-5 py-20">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-accent-bright">404</p>
      <h1 className="mt-2 text-4xl font-extrabold">That page isn’t on the map.</h1>
      <p className="mt-3 text-sm text-white/70">The shop and the sample events are still available.</p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className="btn btn-primary">Home</Link>
        <Link href="/shop" className="btn btn-ghost">Shop</Link>
      </div>
    </div>
  );
}
