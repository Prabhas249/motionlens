import type React from "react";
import { CURVE, STROKE, markParts } from "@/lib/brand";

const P = markParts();
const EASE = `cubic-bezier(${CURVE.join(",")})`;

/**
 * The MotionLens mark: the easing curve MotionLens measured on linear.app,
 * between its two handles. `playing` draws the curve with that same easing,
 * then lands the end dot, every 1.8s. It is the loading state. It never spins.
 * `tile` puts it white on a Lens-blue rounded square (the app icon).
 */
export function BrandMark({
  playing = false,
  tile = false,
  className,
  ...props
}: React.ComponentProps<"svg"> & { playing?: boolean; tile?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className} data-playing={playing || undefined} {...props}>
      {playing && (
        <style>{`
          [data-playing] .ml-c { stroke-dasharray: 1; animation: ml-draw 1.8s ${EASE} infinite both; }
          [data-playing] .ml-e { transform-box: fill-box; transform-origin: center; animation: ml-land 1.8s ${EASE} infinite both; }
          @keyframes ml-draw { 0% { stroke-dashoffset: 1 } 55%, 82% { stroke-dashoffset: 0; opacity: 1 } 100% { stroke-dashoffset: 0; opacity: 0 } }
          @keyframes ml-land { 0%, 30% { transform: scale(0) } 50%, 82% { transform: none; opacity: 1 } 100% { transform: none; opacity: 0 } }
          @media (prefers-reduced-motion: reduce) {
            [data-playing] .ml-c, [data-playing] .ml-e { animation: ml-fade 1.8s ease-in-out infinite both; stroke-dasharray: none; }
            @keyframes ml-fade { 50% { opacity: .4 } }
          }
        `}</style>
      )}
      {tile && <rect width="64" height="64" rx="15" fill="#2A48F0" />}
      <g transform={tile ? "translate(11.52 11.52) scale(0.64)" : undefined} fill="currentColor" stroke="currentColor" color={tile ? "#fff" : undefined}>
        <path className="ml-c" d={P.curve} fill="none" strokeWidth={STROKE} strokeLinecap="round" pathLength={1} />
        <path d={P.start} stroke="none" />
        <path className="ml-e" d={P.end} stroke="none" />
      </g>
    </svg>
  );
}

/** Tile + name: the header lockup. The name is the page's sans at medium weight, tight. */
export function BrandLockup({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <BrandMark tile style={{ width: size, height: size }} />
      <span className="font-medium tracking-[-0.035em]">MotionLens</span>
    </span>
  );
}
