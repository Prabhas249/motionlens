"use client";

import * as React from "react";
import { LINEAR_SAMPLE, shortEasing } from "@marketing/lib/linear-sample";

const SPAN = 3600; // ms shown on the ruler
const LEAD = 500; // pause before the replay starts
const TICKS = [0, 500, 1000, 1500, 2000, 2500, 3000, 3500];

function Curve({ b }: { b: readonly number[] }) {
  const [x1, y1, x2, y2] = b;
  return (
    <svg viewBox="-1 -1 18 18" className="size-4 shrink-0 overflow-visible" aria-hidden>
      <path
        d={`M0 16C${x1 * 16} ${16 - y1 * 16} ${x2 * 16} ${16 - y2 * 16} 16 0`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * linear.app's real page-load choreography as a timeline. Pressing play grows
 * every bar with the delay, duration and easing that was measured, so the
 * picture replays Linear's actual load at its actual speed.
 */
export function TimelineWindow() {
  const [run, setRun] = React.useState(0); // bump to replay
  const [on, setOn] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  // Play the first time it comes into view.
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setOn(true);
        io.disconnect();
      }
    }, { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const replay = () => {
    setOn(false);
    setRun((r) => r + 1);
    requestAnimationFrame(() => requestAnimationFrame(() => setOn(true)));
  };

  const { rows, site, measured, seconds } = LINEAR_SAMPLE;

  return (
    <div ref={ref} className="overflow-hidden rounded-[18px] bg-white text-[#0B0B0C] shadow-[0_1px_0_rgb(0_0_0/0.04),0_24px_60px_-20px_rgb(10_20_80/0.45)]">
      <div className="flex items-center gap-3 border-b border-[#ecebe6] px-5 py-3.5">
        <span className="flex gap-1.5" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-2.5 rounded-full bg-[#e4e3de]" />
          ))}
        </span>
        <p className="min-w-0 truncate text-[13px]">
          <span className="font-medium">{site}</span>
          <span className="text-[#8a9096]"> · page load · {measured} animations read in {seconds}s</span>
        </p>
        <button
          type="button"
          onClick={replay}
          className="ml-auto shrink-0 rounded-full px-3 py-1 text-[13px] text-[#5d646a] transition-[background-color,color,transform] duration-150 ease-out hover:bg-[#F4F3EF] hover:text-[#0B0B0C] active:scale-[0.96]"
        >
          Replay
        </button>
      </div>

      <div className="relative px-5 pt-3 pb-5" key={run}>
        {/* ruler */}
        <div className="grid grid-cols-[1fr] md:grid-cols-[200px_1fr_168px] md:gap-4">
          <div className="hidden md:block" />
          <div className="relative h-6 font-mono text-[11px] tabular-nums text-[#8a9096]">
            {TICKS.map((t) => (
              <span key={t} className="absolute -translate-x-1/2 first:translate-x-0" style={{ left: `${(t / SPAN) * 100}%` }}>
                {t === 0 ? "0" : `${t / 1000}s`}
              </span>
            ))}
          </div>
        </div>

        <ul className="relative">
          {rows.map((r) => (
            <li key={r.name} className="grid grid-cols-[1fr] items-center gap-x-4 gap-y-1.5 border-t border-[#f1f0eb] py-2.5 md:grid-cols-[200px_1fr_168px]">
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium">{r.name}</div>
                <div className="truncate text-[12px] text-[#8a9096]">
                  {r.what}
                  {r.stagger && ` · ×${r.stagger.count}, ${r.stagger.gap}ms apart`}
                </div>
              </div>
              <div className="relative h-5">
                {TICKS.slice(1).map((t) => (
                  <span key={t} aria-hidden className="absolute inset-y-0 w-px bg-[#f1f0eb]" style={{ left: `${(t / SPAN) * 100}%` }} />
                ))}
                <div
                  className="absolute inset-y-[3px] origin-left rounded-full bg-[#2A48F0] motion-reduce:!scale-x-100 motion-reduce:!transition-none"
                  style={{
                    left: `${(r.start / SPAN) * 100}%`,
                    width: `${(r.duration / SPAN) * 100}%`,
                    transform: on ? "scaleX(1)" : "scaleX(0)",
                    transition: on ? `transform ${r.duration}ms cubic-bezier(${r.bezier.join(",")}) ${LEAD + r.start}ms` : "none",
                  }}
                />
                <span className="absolute top-1/2 -translate-y-1/2 pl-1.5 font-mono text-[11px] tabular-nums text-[#5d646a]" style={{ left: `${((r.start + r.duration) / SPAN) * 100}%` }}>
                  {r.duration}ms
                </span>
              </div>
              <div className="hidden items-center gap-2 text-[#2A48F0] md:flex">
                <Curve b={r.bezier} />
                <span className="truncate font-mono text-[12px] text-[#0B0B0C]" title={r.easing}>
                  {shortEasing(r.easing)}
                </span>
              </div>
            </li>
          ))}
          {/* playhead, moving at real speed */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 hidden w-px bg-[#0B0B0C]/70 motion-reduce:hidden md:block"
            style={{
              left: `calc(200px + 1rem + (100% - 200px - 168px - 2rem) * ${on ? 1 : 0})`,
              opacity: on ? 1 : 0,
              transition: on ? `left ${SPAN}ms linear ${LEAD}ms, opacity 200ms ease-out` : "none",
            }}
          />
        </ul>
      </div>
    </div>
  );
}
