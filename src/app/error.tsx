"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg px-5 py-20">
      <h1 className="text-4xl font-extrabold">Something stalled.</h1>
      <p className="mt-3 text-sm text-white/70">Refresh and try that again. If it keeps happening, come back in a few minutes.</p>
      <button className="btn btn-primary mt-6" type="button" onClick={() => reset()}>
        Try again
      </button>
    </div>
  );
}
