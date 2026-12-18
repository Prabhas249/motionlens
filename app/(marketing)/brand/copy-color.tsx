"use client";

import { useState } from "react";

export function CopyColor({ name, hex, fg, wide, ring }: { name: string; hex: string; fg: string; wide?: boolean; ring?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(hex).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        });
      }}
      className={`flex min-h-[200px] cursor-pointer flex-col justify-end rounded-[22px] p-5 text-left transition-transform duration-150 ease-out active:scale-[0.96] ${wide ? "col-span-2 md:col-span-1" : ""}`}
      style={{ background: hex, color: fg, boxShadow: ring ? "inset 0 0 0 1px rgb(0 0 0 / 0.08)" : undefined }}
    >
      <span className="text-[15px] font-medium">{name}</span>
      <span aria-live="polite" className="font-mono text-[12px] tabular-nums opacity-75">
        {copied ? "Copied" : hex}
      </span>
    </button>
  );
}
