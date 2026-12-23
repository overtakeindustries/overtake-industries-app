"use client";

import { useEffect, useState } from "react";

function parts(target: number) {
  const delta = Math.max(0, target - Date.now());
  const total = Math.floor(delta / 1000);
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
    done: delta <= 0,
  };
}

export function EventCountdown({ startsAt }: { startsAt: string }) {
  const target = new Date(startsAt).getTime();
  const [time, setTime] = useState(() => parts(target));

  useEffect(() => {
    const timer = window.setInterval(() => setTime(parts(target)), 1000);
    return () => window.clearInterval(timer);
  }, [target]);

  if (Number.isNaN(target) || time.done) return null;

  const cells = [
    ["Days", time.days],
    ["Hours", time.hours],
    ["Minutes", time.minutes],
    ["Seconds", time.seconds],
  ] as const;

  return (
    <div className="mt-5 grid grid-cols-4 gap-2" aria-live="polite">
      {cells.map(([label, value]) => (
        <div key={label} className="border border-white/10 bg-[#121212] px-2 py-3 text-center">
          <p className="text-2xl font-extrabold tabular-nums">{String(value).padStart(2, "0")}</p>
          <p className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/50">{label}</p>
        </div>
      ))}
    </div>
  );
}
