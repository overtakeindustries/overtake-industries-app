"use client";

import { useState } from "react";

export function FaqAccordion({ items }: { items: Array<{ question: string; answer: string }> }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="mt-8 divide-y divide-white/10 border-y border-white/10">
      {items.map((item, index) => {
        const expanded = open === index;
        return (
          <div key={item.question}>
            <button
              type="button"
              className="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left"
              aria-expanded={expanded}
              onClick={() => setOpen(expanded ? null : index)}
            >
              <span className="font-extrabold">{item.question}</span>
              <span className="text-accent-bright">{expanded ? "–" : "+"}</span>
            </button>
            {expanded ? <p className="pb-4 text-sm leading-relaxed text-white/75">{item.answer}</p> : null}
          </div>
        );
      })}
    </div>
  );
}
