import { isBezier, isTimed, easingOf, ms } from "@/lib/blueprint-export";
import type { Motion } from "@/lib/engine/types";

/** The easing itself, drawn: time across, progress up. Overshoot is allowed to leave the box. */
export function Curve({ b }: { b: number[] }) {
  const [x1, y1, x2, y2] = b;
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0 overflow-visible" aria-hidden>
      <path
        d={`M1 15 C${1 + x1 * 14} ${15 - y1 * 14} ${1 + x2 * 14} ${15 - y2 * 14} 15 1`}
        fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round"
      />
    </svg>
  );
}

export function MotionTimeline({ motion }: { motion: Motion[] }) {
  const rows = motion.filter(isTimed).sort((a, b) => a.start_ms - b.start_ms);
  if (!rows.length) return null;
  const end = Math.max(...rows.map((m) => m.start_ms + m.duration_ms));
  const step = [50, 100, 250, 500, 1000, 2000, 5000, 10000].find((s) => end / s <= 5) ?? 10000;
  const ticks = Array.from({ length: Math.floor(end / step) + 1 }, (_, i) => i * step);

  return (
    <div className="rounded-lg border bg-card px-4 pt-3 pb-4">
      <div className="relative mb-3 h-4 text-[11px] tabular-nums text-muted-foreground" aria-hidden>
        {ticks.map((t) => (
          <span key={t} className="absolute" style={t / end > 0.92 ? { right: 0 } : { left: `${(t / end) * 100}%` }}>
            {t === 0 ? "0" : ms(t)}
          </span>
        ))}
      </div>
      <ol className="space-y-3">
        {rows.map((m, i) => (
          <li key={i}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">{m.element || "Element"}</span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                <span className="text-foreground">{ms(m.duration_ms)}</span> at {ms(m.start_ms)}
              </span>
            </div>
            <div className="relative mt-1.5 h-2 rounded-full bg-muted">
              <div
                className="absolute inset-y-0 min-w-1 rounded-full bg-primary"
                style={{ left: `${(m.start_ms / end) * 100}%`, width: `${(m.duration_ms / end) * 100}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              {isBezier(m.bezier) && <Curve b={m.bezier} />}
              <span className="min-w-0 truncate">{easingOf(m)}</span>
              {!!m.stagger_ms && <span className="shrink-0 tabular-nums">· {ms(m.stagger_ms)} stagger</span>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
