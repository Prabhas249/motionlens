import type React from "react";
import { MARK_BOX, markParts } from "@/lib/brand";

const P = markParts();

/**
 * The MotionLens mark: a moving point, smeared while fast, coming to rest in a lens.
 * `playing` replays that: the dashes stream in and the dot settles, once every
 * 1.6s. Use it while something is being measured. It never spins.
 */
export function BrandMark({
  playing = false,
  className,
  ...props
}: React.ComponentProps<"svg"> & { playing?: boolean }) {
  return (
    <svg
      viewBox={`0 0 ${MARK_BOX.w} ${MARK_BOX.h}`}
      fill="currentColor"
      aria-hidden
      className={className}
      data-playing={playing || undefined}
      {...props}
    >
      {playing && (
        <style>{`
          [data-playing] .ml-t { animation: ml-trail 1.6s cubic-bezier(.23,1,.32,1) infinite both; }
          [data-playing] .ml-d { transform-box: fill-box; transform-origin: center; animation: ml-dot 1.6s cubic-bezier(.23,1,.32,1) infinite both; }
          @keyframes ml-trail { 0% { opacity: 0; transform: translateX(-8px) } 28% { opacity: 1; transform: none } 72% { opacity: 1 } 100% { opacity: 0 } }
          @keyframes ml-dot { 0%, 24% { transform: scale(.35) } 52%, 86% { transform: none } 100% { transform: scale(.35) } }
          @media (prefers-reduced-motion: reduce) {
            [data-playing] .ml-t { animation: none; }
            [data-playing] .ml-d { animation: ml-fade 1.6s ease-in-out infinite both; }
            @keyframes ml-fade { 50% { opacity: .35 } }
          }
        `}</style>
      )}
      {P.trail.map((d, i) => (
        <path key={i} className="ml-t" d={d} style={playing ? { animationDelay: `${i * 120}ms` } : undefined} />
      ))}
      <path d={P.lens} />
      <path className="ml-d" d={P.dot} />
    </svg>
  );
}

/** Mark + name. The name is set in the page's sans at medium weight, tight. */
export function BrandLockup({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ""}`}>
      <BrandMark className={markClassName ?? "h-[0.9em] w-auto"} />
      <span className="font-medium tracking-[-0.035em]">MotionLens</span>
    </span>
  );
}
