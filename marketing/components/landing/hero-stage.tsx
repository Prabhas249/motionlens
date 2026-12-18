"use client";

import * as React from "react";
import { LINEAR_SAMPLE, shortEasing } from "@marketing/lib/linear-sample";

/*
 * linear.app's page load, rebuilt on a wireframe from nothing but the numbers
 * MotionLens measured (delays, durations, easings, offsets, blur). Beside it,
 * the measurement itself, filling in at the same moment. The words and shapes
 * are ours; only the motion is Linear's.
 */

const LEAD = 600; // ms before the replay starts
const LOOP = 6800; // replay every LOOP ms
const R = LINEAR_SAMPLE.rows;
const at = (name: string) => R.find((r) => r.name.startsWith(name))!;

type Kind = "rise20" | "rise48" | "rise32" | "fade" | "flash" | "stack";
function anim(row: ReturnType<typeof at>, kind: Kind, extraDelay = 0): React.CSSProperties {
  return {
    animation: `ml-${kind} ${row.duration}ms ${row.easing} ${LEAD + row.start + extraDelay}ms both`,
  };
}

const WORDS = ["Linear’s", "page", "load,", "rebuilt", "from", "nothing", "but", "measurements."];

function Page() {
  const head = at("Headline");
  const stack = at("Stacked");
  return (
    <div className="relative h-full overflow-hidden rounded-[14px] bg-[#0f1011] text-white" style={anim(at("Product frame"), "fade")}>
      {/* nav */}
      <div className="flex items-center gap-2 px-5 pt-4 text-[10px] text-white/40">
        <span className="size-3 rounded-[4px] bg-white/80" />
        <span className="ml-3 h-1.5 w-8 rounded-full bg-white/15" />
        <span className="h-1.5 w-8 rounded-full bg-white/15" />
        <span className="h-1.5 w-8 rounded-full bg-white/15" />
        <span className="ml-auto h-5 w-14 rounded-full bg-white/90" />
      </div>

      <div className="px-[7%] pt-[6%]">
        <span className="inline-block rounded-full bg-white/10 px-2.5 py-1 text-[10px] text-white/70" style={anim(at("“New"), "rise20")}>
          New · measured in 8s →
        </span>
        <p className="mt-3 max-w-[22ch] text-[clamp(20px,2.6vw,34px)] font-medium leading-[1.05] tracking-[-0.035em]">
          {WORDS.map((w, i) => (
            <span key={i} className="inline-block whitespace-pre" style={anim(head, "rise20", i * head.stagger!.gap)}>
              {w}{" "}
            </span>
          ))}
        </p>
        <div className="mt-4 flex gap-2" style={anim(at("Get started"), "rise20")}>
          <span className="h-6 w-20 rounded-full bg-white" />
          <span className="h-6 w-24 rounded-full bg-white/10" />
        </div>
      </div>

      {/* app screenshot */}
      <div className="absolute inset-x-[7%] top-[54%] bottom-[-12%] lg:top-[46%]" style={anim(at("App screenshot"), "rise48")}>
        <div className="relative flex h-full overflow-hidden rounded-t-[12px] border border-white/10 bg-[#16171a]">
          <div className="w-[22%] space-y-2 border-r border-white/5 p-3" style={anim(at("Sidebar"), "fade")}>
            {[70, 55, 62, 48, 58].map((w, i) => (
              <span key={i} className="block h-1.5 rounded-full bg-white/15" style={{ width: `${w}%` }} />
            ))}
          </div>
          <div className="flex-1 space-y-2.5 p-4" style={anim(at("Sidebar"), "fade")}>
            <span className="block h-2 w-1/3 rounded-full bg-white/25" />
            {[90, 76, 84].map((w, i) => (
              <span key={i} className="block h-1.5 rounded-full bg-white/10" style={{ width: `${w}%` }} />
            ))}
          </div>
          {/* stacked cards, 80ms apart */}
          <div className="absolute right-4 bottom-[22%] w-[34%]">
            {[18, 14, 8].map((dy, i) => (
              <span
                key={i}
                className="absolute inset-x-0 h-10 rounded-[8px] border border-white/10 bg-[#1d1f23]"
                style={{ bottom: i * 8, transform: `scale(${1 - i * 0.05})`, ["--dy" as string]: `${dy}px`, ...anim(stack, "stack", (2 - i) * stack.stagger!.gap), zIndex: 3 - i }}
              />
            ))}
          </div>
        </div>
        {/* shine flash over the frame */}
        <div className="pointer-events-none absolute inset-0 rounded-t-[12px] bg-[radial-gradient(60%_50%_at_50%_0%,rgba(255,255,255,0.18),transparent_70%)]" style={anim(at("Shine"), "flash")} />
      </div>

      {/* composer */}
      <div className="absolute bottom-[7%] left-[16%] w-[44%] rounded-[12px] border border-white/10 bg-[#202227]/95 p-3 shadow-2xl" style={anim(at("Composer"), "rise32")}>
        <span className="block h-1.5 w-2/3 rounded-full bg-white/25" />
        <div className="mt-3 flex items-center justify-between">
          <span className="h-1.5 w-1/4 rounded-full bg-white/10" />
          <span className="size-4 rounded-full bg-white/80" />
        </div>
      </div>

      {/* logos */}
      <div className="absolute inset-x-[7%] bottom-[2.5%] flex justify-between" style={anim(at("Customer"), "fade")}>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="h-1.5 w-[12%] rounded-full bg-white/20" />
        ))}
      </div>
    </div>
  );
}

function Readout({ playing }: { playing: boolean }) {
  const [t, setT] = React.useState(0);
  React.useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const t0 = performance.now() + LEAD;
    const tick = (now: number) => {
      setT(Math.max(0, Math.min(3500, now - t0)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  return (
    <div className="flex h-full flex-col text-[#0B0B0C]">
      <div className="flex items-baseline justify-between border-b border-[#ecebe6] pb-3">
        <p className="text-[13px]">
          <span className="font-medium">{LINEAR_SAMPLE.site}</span>
          <span className="text-[#8a9096]"> · {LINEAR_SAMPLE.measured} read</span>
        </p>
        <span className="font-mono text-[13px] tabular-nums text-[#2A48F0]" aria-hidden>
          {(t / 1000).toFixed(2)}s
        </span>
      </div>
      <ul className="flex-1">
        {R.map((r) => {
          const state = t >= r.start + r.duration ? "done" : t >= r.start ? "now" : "next";
          return (
            <li key={r.name} className="border-b border-[#f1f0eb] py-[7px] last:border-b-0 max-lg:[&:nth-child(n+7)]:hidden">
              <div className="flex items-baseline justify-between gap-3">
                <span className={`truncate text-[12.5px] transition-colors duration-150 ${state === "next" ? "text-[#9aa0a6]" : "font-medium"}`}>{r.name}</span>
                <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#5d646a]">
                  {r.start}+{r.duration}ms
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <span className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-[#eeede8]">
                  <span
                    className="absolute inset-0 origin-left rounded-full bg-[#2A48F0]"
                    style={playing ? { animation: `ml-grow ${r.duration}ms ${r.easing} ${LEAD + r.start}ms both` } : { transform: "scaleX(1)" }}
                  />
                </span>
                <span className="w-[104px] shrink-0 truncate text-right font-mono text-[10.5px] text-[#8a9096]">{shortEasing(r.easing)}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function HeroStage() {
  const [run, setRun] = React.useState(0);
  const [reduced, setReduced] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Replay on a loop while on screen.
  React.useEffect(() => {
    if (!visible || reduced) return;
    const id = setInterval(() => setRun((r) => r + 1), LOOP);
    return () => clearInterval(id);
  }, [visible, reduced]);

  const playing = visible && !reduced;

  return (
    <div ref={ref} data-stage className="grid grid-cols-1 gap-3 rounded-[22px] bg-white p-3 shadow-[0_1px_0_rgb(0_0_0/0.04),0_30px_80px_-24px_rgb(10_20_80/0.55)] lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <style>{`
        @keyframes ml-rise20 { from { opacity: 0; transform: translateY(20%) } }
        @keyframes ml-rise48 { from { opacity: 0; transform: translateY(48px); filter: blur(6px) } }
        @keyframes ml-rise32 { from { opacity: 0; transform: translateY(32px); filter: blur(6px) } }
        @keyframes ml-stack { from { opacity: 0; translate: 0 var(--dy) } }
        @keyframes ml-fade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes ml-flash { 0% { opacity: 0 } 50% { opacity: 1 } 100% { opacity: 0 } }
        @keyframes ml-grow { from { transform: scaleX(0) } }
        @media (prefers-reduced-motion: reduce) { [data-stage] * { animation: none !important } }
      `}</style>
      <div className="relative aspect-[4/5] sm:aspect-[16/12] lg:aspect-auto lg:min-h-[520px]" key={`p${run}`}>
        {playing || reduced ? <Page /> : <div className="h-full rounded-[14px] bg-[#0f1011]" />}
      </div>
      <div className="min-w-0 px-3 pt-3 pb-2" key={`r${run}`}>
        <Readout playing={playing} />
      </div>
    </div>
  );
}
