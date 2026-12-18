import type React from "react";
import { MARK_BOX, framePaths } from "@/lib/brand";

const PATHS = framePaths();

/**
 * The MotionLens mark: four frames of one dot easing to a stop.
 * `playing` lights the frames in turn, oldest first, like the motion replaying.
 * Use it while something is being measured. It never spins.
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
          [data-playing] path { animation: ml-frame 1.4s cubic-bezier(.23,1,.32,1) infinite both; }
          @keyframes ml-frame { 0% { opacity: .18 } 14% { opacity: 1 } 62% { opacity: 1 } 86%, 100% { opacity: .18 } }
          @media (prefers-reduced-motion: reduce) { [data-playing] path { animation: none; } }
        `}</style>
      )}
      {PATHS.map((d, i) => (
        <path key={i} d={d} style={playing ? { animationDelay: `${i * 110}ms` } : undefined} />
      ))}
    </svg>
  );
}

/** Mark + name. The name is set in the page's sans at medium weight, tight. */
export function BrandLockup({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ""}`}>
      <BrandMark className={markClassName ?? "h-[0.72em] w-auto"} />
      <span className="font-medium tracking-[-0.035em]">MotionLens</span>
    </span>
  );
}
