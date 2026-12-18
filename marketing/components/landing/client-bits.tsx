"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@marketing/lib/utils";

/** A command with a copy button whose icon crossfades to a tick. */
export function CopyCommand({ command, label }: { command: string; label: string }) {
  const [done, setDone] = React.useState(false);
  const icon = "absolute size-4 transition-[transform,opacity,filter] duration-300 ease-[cubic-bezier(0.2,0,0,1)]";
  return (
    <div className="relative rounded-[14px] bg-[#0B0B0C] text-[#e8e8e6]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-[12px] text-white/55">
        {label}
        <button
          type="button"
          onClick={() => {
            navigator.clipboard.writeText(command);
            setDone(true);
            setTimeout(() => setDone(false), 1400);
          }}
          className="inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-white/80 transition-[background-color,transform] duration-150 ease-out hover:bg-white/10 active:scale-[0.96]"
        >
          <span className="relative grid size-4 place-items-center" aria-hidden>
            <Copy className={cn(icon, done ? "scale-25 opacity-0 blur-[4px]" : "scale-100 opacity-100 blur-none")} />
            <Check className={cn(icon, done ? "scale-100 opacity-100 blur-none" : "scale-25 opacity-0 blur-[4px]")} />
          </span>
          <span aria-live="polite">{done ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-4 font-mono text-[13px] leading-[1.7]">{command}</pre>
    </div>
  );
}

export type Clip = { id: string; title: string; tag: string; credit: string; poster: string; video: string };

/** Real clips. Each one plays only while it is on screen, muted, and never with reduced motion. */
export function ClipCard({ clip }: { clip: Clip }) {
  const ref = React.useRef<HTMLVideoElement>(null);
  React.useEffect(() => {
    const v = ref.current;
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.4 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <figure className="group">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[16px] bg-[#F4F3EF]">
        <video
          ref={ref}
          src={clip.video}
          poster={clip.poster}
          muted
          loop
          playsInline
          preload="none"
          aria-label={clip.title}
          className="size-full object-cover"
        />
        <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2 py-0.5 text-[12px] font-medium text-[#0B0B0C] backdrop-blur">
          {clip.tag}
        </span>
      </div>
      <figcaption className="mt-3 text-[14px] leading-[1.45]">
        {clip.title}
        <span className="block text-[13px] text-[#8a9096]">{clip.credit}</span>
      </figcaption>
    </figure>
  );
}
