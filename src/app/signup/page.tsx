import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { getViewer } from "@/lib/identity";
import { pageMetadata } from "@/lib/seo";
import { safeNext } from "@/lib/validate";

export const metadata: Metadata = pageMetadata({
  title: "Sign up",
  description: "Create an Overtake Industries shopper account to save a bag and RSVPs.",
  path: "/signup",
});

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const { user } = await getViewer();
  const destination = safeNext(next);
  if (user) redirect(destination);
  return (
    <div className="mx-auto max-w-md px-5 py-10">
      <img src="/brand/logo-white.png" alt="Overtake Industries" className="h-24 w-auto" />
      <h1 className="mt-6 text-4xl font-extrabold">Create account</h1>
      <p className="mt-2 text-sm text-white/65">Free shopper account. No payment details yet.</p>
      <div className="mt-6">
        <AuthForm mode="signup" nextPath={destination} />
      </div>
    </div>
  );
}
