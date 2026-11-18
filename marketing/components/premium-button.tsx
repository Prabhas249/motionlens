"use client";

import type { CSSProperties } from "react";
import { cn } from "@marketing/lib/utils";

interface PremiumButtonProps {
  text?: string;
  className?: string;
  onClick?: () => void;
}

/* The brand CTA: a cobalt tile of pixel dots with an arrow sweeping through it.

   The sweep used to be a React interval re-rendering all 25 dots every 100ms —
   ~10 renders a second, forever, on the hero of every page. It is a purely
   decorative loop, so it now runs entirely in CSS: each dot is one keyframe
   animation, phase-shifted by its column. Zero JavaScript, off the main thread,
   and it stops when the user asks for reduced motion (the global reset in
   styles/motion.css freezes it). */
const ROW_SHIFT = [2, 1, 0, 1, 2]; // rows 0 & 4 light two steps after their column
const CYCLE_MS = 1400; // 14 steps of 100ms, matching the old sweep

const PremiumButton = ({
  text = "Premium Button",
  className,
  onClick,
}: PremiumButtonProps) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "press lift relative flex h-11 items-center gap-2 rounded-lg bg-black pl-12 pr-4 tracking-tight text-white",
        "border border-white/10 dark:border-neutral-800",
        "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-neutral-900",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2A48F0] focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      <PixelArrow />
      <span className="font-medium">{text}</span>
    </button>
  );
};

const PixelArrow = () => (
  <span className="absolute inset-y-0 left-1 my-auto flex size-9 flex-col items-center justify-center gap-px rounded-[4px] bg-[#2A48F0] shadow-sm">
    {ROW_SHIFT.map((shift, row) => (
      <span key={row} className="flex gap-[2px]">
        {[0, 1, 2, 3, 4].map((col) => (
          <span
            key={col}
            className={
              "inline-block size-[3px] bg-white motion-reduce:animate-none " +
              (row === 2 ? "pixel-dot pixel-dot-mid" : "pixel-dot")
            }
            style={
              {
                "--i": col + shift,
                animationDelay: `calc(var(--i) * 100ms - ${CYCLE_MS}ms)`,
              } as CSSProperties
            }
          />
        ))}
      </span>
    ))}
  </span>
);

export default PremiumButton;
