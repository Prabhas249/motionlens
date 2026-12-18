import type React from "react";
import { BALL, BRAND, STROKE, TILE, bounceKeyframes, markParts } from "@/lib/brand";

const P = markParts();
const K = bounceKeyframes();

/**
 * The MotionLens mark: a bouncing ball whose path is a lowercase m (see lib/brand.ts).
 * `playing` is the loading state: the ball drops, draws the m as it bounces with real
 * gravity, lands as the full stop, every 1.8s. It never spins.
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
          [data-playing] .ml-t { stroke-dasharray: 1; animation: ml-trail 1.8s linear infinite both; }
          [data-playing] .ml-b { transform-box: fill-box; transform-origin: 50% 100%; animation: ml-ball 1.8s linear infinite both; }
          @keyframes ml-trail { ${K.trail} }
          @keyframes ml-ball { ${K.ball} }
          @media (prefers-reduced-motion: reduce) {
            [data-playing] .ml-t, [data-playing] .ml-b { animation: ml-fade 1.8s ease-in-out infinite both; stroke-dasharray: none; }
            @keyframes ml-fade { 50% { opacity: .4 } }
          }
        `}</style>
      )}
      {tile && <rect width="64" height="64" rx="15" fill={BRAND.blue} />}
      <g transform={tile ? TILE : undefined} color={tile ? "#fff" : undefined}>
        <path className="ml-t" d={P.trail} fill="none" stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
        <circle className="ml-b" cx={BALL.cx} cy={BALL.cy} r={BALL.r} fill="currentColor" />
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
