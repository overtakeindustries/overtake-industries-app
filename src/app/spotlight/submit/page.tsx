import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SpotlightSubmitForm } from "@/components/SpotlightSubmitForm";
import { getViewer } from "@/lib/identity";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Submit Your Build",
  description: "Submit a real OTI Build Spotlight application with photos, specs, and publishing permission.",
  path: "/spotlight/submit",
});

export default async function SpotlightSubmitPage() {
  const { user } = await getViewer();
  if (!user) redirect("/login?next=/spotlight/submit");
  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/45">OTI Build Spotlight</p>
      <h1 className="text-4xl font-extrabold">Submit Your Build</h1>
      <p className="mt-3 text-sm leading-relaxed text-white/70">
        Share real photos and specs. Submissions stay pending and never appear publicly until an admin approves them.
      </p>
      <SpotlightSubmitForm />
    </div>
  );
}
