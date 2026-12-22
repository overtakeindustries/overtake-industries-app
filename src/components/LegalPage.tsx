import Link from "next/link";

export function LegalPage({
  kicker,
  title,
  updated,
  children,
}: {
  kicker: string;
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">{kicker}</p>
      <h1 className="mt-2 text-4xl font-extrabold leading-tight">{title}</h1>
      <p className="mt-3 text-sm text-white/55">Overtake Industries LLC · Victorville, California · Updated {updated}</p>
      <div className="legal-copy mt-8 space-y-8 text-sm leading-relaxed text-white/75">{children}</div>
      <p className="mt-10 text-sm text-white/55">
        Questions:{" "}
        <a href="mailto:overtakeindustry@gmail.com" className="font-bold text-white underline">
          overtakeindustry@gmail.com
        </a>
        {" · "}
        <Link href="/privacy" className="font-bold text-white underline">
          Privacy
        </Link>
        {" · "}
        <Link href="/terms" className="font-bold text-white underline">
          Terms
        </Link>
        {" · "}
        <Link href="/contact" className="font-bold text-white underline">
          Contact
        </Link>
      </p>
    </article>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-extrabold text-white">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}
