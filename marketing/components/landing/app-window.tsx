"use client";

import * as React from "react";
import { LINEAR_SAMPLE, shortEasing, type SampleRow } from "@marketing/lib/linear-sample";

/*
 * The MotionLens result screen, as the app shows it, for a real run on
 * linear.app. The footage is linear.app's own load (25 frames, 150ms apart,
 * captured with Chrome's screencast); the tracks are what MotionLens measured.
 * One clock drives both, so the bars light up as the page does.
 */

const FRAMES = 25;
const STEP = 150;
const SPAN = 3600;
const HOLD = 1800;
const ROWS = LINEAR_SAMPLE.rows;

function bezier([x1, y1, x2, y2]: SampleRow["bezier"]) {
  const at = (a: number, b: number, t: number) => 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t ** 2 + t ** 3;
  return (x: number) => {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      if (at(x1, x2, m) < x) lo = m;
      else hi = m;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

function useClock(on: boolean) {
  const [t, setT] = React.useState(SPAN);
  React.useEffect(() => {
    if (!on) return;
    let raf = 0;
    let last = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      if (now - last > 33) {
        last = now;
        setT(Math.min(SPAN, (now - t0) % (SPAN + HOLD)));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on]);
  return t;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[“”"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function Curve({ row, p }: { row: SampleRow; p: number }) {
  const [x1, y1, x2, y2] = row.bezier;
  const S = 120;
  const P = (x: number, y: number) => `${8 + x * S} ${8 + (1 - y) * S}`;
  const f = bezier(row.bezier);
  return (
    <svg viewBox="0 0 136 136" className="h-[118px] w-[118px] shrink-0" aria-hidden>
      <rect x="8" y="8" width={S} height={S} rx="4" fill="#f6f7fb" />
      <path d={`M${P(0, 0)} L${P(x1, y1)} M${P(1, 1)} L${P(x2, y2)}`} stroke="#c6cbe0" strokeWidth="1" strokeDasharray="2 3" />
      <path d={`M${P(0, 0)} C${P(x1, y1)} ${P(x2, y2)} ${P(1, 1)}`} fill="none" stroke="#2A48F0" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx={8 + p * S} cy={8 + (1 - f(p)) * S} r="4.5" fill="#2A48F0" stroke="white" strokeWidth="2" />
    </svg>
  );
}

const SIDEBAR = [
  { site: "linear.app", what: "Page load · Desktop", on: true },
  { site: "vercel.com", what: "Page load · Desktop" },
  { site: "stripe.com", what: "Scroll · Desktop" },
  { site: "raycast.com", what: "Page load · Phone" },
  { site: "onboarding.mov", what: "Recording · 12s" },
];

export function AppWindow() {
  const ref = React.useRef<HTMLDivElement>(null);
  const [visible, setVisible] = React.useState(false);
  const [reduced, setReduced] = React.useState(false);
  const [sel, setSel] = React.useState(4);
  const [tab, setTab] = React.useState<"css" | "framer" | "gsap">("css");

  React.useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.05 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  const t = useClock(visible && !reduced);
  const frame = Math.min(FRAMES - 1, Math.round(t / STEP));
  const row = ROWS[sel];
  const p = Math.max(0, Math.min(1, (t - row.start) / row.duration));
  const cls = slug(row.name);
  const ms = (n: number) => `${n}ms`;
  const code = {
    css: `.${cls} {\n  animation: enter ${ms(row.duration)}\n    ${row.easing}\n    ${ms(row.start)} both;\n}`,
    framer: `<motion.div\n  transition={{\n    duration: ${row.duration / 1000},\n    delay: ${row.start / 1000},\n    ease: [${row.bezier.join(", ")}],\n  }}\n/>`,
    gsap: `gsap.from(".${cls}", {\n  duration: ${row.duration / 1000},\n  delay: ${row.start / 1000},\n  ease: CustomEase.create("m",\n    "${row.bezier.join(",")}"),\n});`,
  }[tab];

  return (
    <div
      ref={ref}
      className="overflow-hidden rounded-[18px] bg-white text-[#0B0B0C] shadow-[0_0_0_1px_rgb(15_23_80/0.08),0_2px_4px_rgb(15_23_80/0.04),0_40px_100px_-30px_rgb(15_23_80/0.45)]"
    >
      {/* browser bar */}
      <div className="flex h-11 items-center gap-3 border-b border-[#eef0f4] bg-[#fbfbfc] px-4">
        <span className="flex gap-1.5" aria-hidden>
          <i className="size-[11px] rounded-full bg-[#ff5f57]" />
          <i className="size-[11px] rounded-full bg-[#febc2e]" />
          <i className="size-[11px] rounded-full bg-[#28c840]" />
        </span>
        <span className="mx-auto flex h-7 w-full max-w-[380px] items-center justify-center rounded-[8px] bg-[#f0f1f4] text-[12px] text-[#6b7178]">
          motionlens.dev/dashboard
        </span>
        <span className="w-[52px]" aria-hidden />
      </div>

      <div className="grid h-[clamp(520px,46vw,640px)] grid-cols-1 md:grid-cols-[minmax(0,1fr)_280px] lg:grid-cols-[200px_minmax(0,1fr)_300px]">
        {/* sidebar */}
        <aside className="hidden flex-col border-r border-[#eef0f4] bg-[#fbfbfc] p-3 text-[13px] lg:flex">
          <div className="flex items-center gap-2 px-2 py-1.5">
            <span className="grid size-5 place-items-center rounded-[5px] bg-[#2A48F0]">
              <svg viewBox="0 0 64 64" className="size-3.5" aria-hidden>
                <path d="M11 53C25.7 11 38.5 11 53 11" fill="none" stroke="white" strokeWidth="9" strokeLinecap="round" />
              </svg>
            </span>
            <span className="font-medium tracking-[-0.02em]">MotionLens</span>
          </div>
          <div className="mt-3 flex h-8 items-center gap-2 rounded-[8px] border border-[#e8eaef] bg-white px-2.5 text-[#8a9096]">
            <span className="text-[#2A48F0]">+</span> New measure
          </div>
          <p className="mt-5 px-2 text-[11.5px] text-[#9aa0a6]">Recent</p>
          <ul className="mt-1.5 space-y-0.5">
            {SIDEBAR.map((s) => (
              <li key={s.site} className={`rounded-[8px] px-2 py-1.5 ${s.on ? "bg-[#eef1fb]" : ""}`}>
                <p className={s.on ? "font-medium" : "text-[#3f454a]"}>{s.site}</p>
                <p className="text-[11.5px] text-[#9aa0a6]">{s.what}</p>
              </li>
            ))}
          </ul>
          <div className="mt-auto rounded-[10px] bg-white p-2.5 text-[12px] text-[#5d646a] shadow-[0_0_0_1px_#eef0f4]">
            <p className="font-medium text-[#0B0B0C]">MCP connected</p>
            <p className="mt-0.5">Claude Code can call analyze_url</p>
          </div>
        </aside>

        {/* main: footage + tracks */}
        <section className="flex min-w-0 flex-col">
          <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
            <div className="min-w-0">
              <p className="truncate text-[15px] font-medium tracking-[-0.01em]">linear.app · page load</p>
              <p className="truncate text-[12.5px] text-[#8a9096]">
                {LINEAR_SAMPLE.measured} animations read from the running page · exact, not estimated
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-[#eaf7ef] px-2.5 py-1 text-[11.5px] text-[#1f7a46]">Measured</span>
          </div>

          <div className="relative mx-5 aspect-[16/10] max-h-[44%] overflow-hidden rounded-[10px] bg-[#08090a] shadow-[0_0_0_1px_rgb(0_0_0/0.06)]">
            {Array.from({ length: FRAMES }, (_, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={`/landing/linear/${String(i).padStart(2, "0")}.webp`}
                alt={i === FRAMES - 1 ? "linear.app's home page, filmed by MotionLens" : ""}
                className="absolute inset-0 size-full object-cover object-top"
                style={{ opacity: i === frame ? 1 : 0 }}
                draggable={false}
              />
            ))}
            <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/60 px-2 py-0.5 font-mono text-[11px] tabular-nums text-white backdrop-blur-sm">
              {(t / 1000).toFixed(2)}s
            </span>
          </div>

          {/* tracks */}
          <div className="relative mt-3 min-h-0 flex-1 px-5 pb-4 [--lw:140px] max-sm:[--lw:104px]">
            <div className="flex text-[10.5px] text-[#9aa0a6]">
              <span className="w-(--lw) shrink-0" />
              <span className="relative h-4 flex-1">
                {[0, 1, 2, 3].map((s) => (
                  <span key={s} className="absolute font-mono tabular-nums" style={{ left: `${((s * 1000) / SPAN) * 100}%` }}>
                    {s}s
                  </span>
                ))}
              </span>
            </div>
            <ul className="relative">
              {ROWS.map((r, i) => {
                const on = t >= r.start && t <= r.start + r.duration;
                return (
                  <li key={r.name}>
                    <button
                      type="button"
                      onClick={() => setSel(i)}
                      className={`flex h-[22px] w-full items-center rounded-[6px] text-left transition-colors duration-100 ${i === sel ? "bg-[#eef1fb]" : "hover:bg-[#f6f7f9]"}`}
                    >
                      <span className={`w-(--lw) shrink-0 truncate pl-1.5 text-[11.5px] ${on || i === sel ? "text-[#0B0B0C]" : "text-[#8a9096]"}`}>
                        {r.name}
                      </span>
                      <span className="relative h-full flex-1">
                        <span
                          className={`absolute top-1/2 h-[8px] -translate-y-1/2 rounded-full transition-colors duration-150 ${on ? "bg-[#2A48F0]" : i === sel ? "bg-[#8d9cf5]" : "bg-[#cfd5f5]"}`}
                          style={{ left: `${(r.start / SPAN) * 100}%`, width: `${(r.duration / SPAN) * 100}%` }}
                        />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <span
              aria-hidden
              className="pointer-events-none absolute top-0 bottom-4 w-px bg-[#0B0B0C]"
              style={{ left: `calc(20px + var(--lw) + (100% - 40px - var(--lw)) * ${t / SPAN})` }}
            />
          </div>
        </section>

        {/* inspector */}
        <aside className="hidden min-w-0 flex-col border-l border-[#eef0f4] p-4 md:flex">
          <p className="text-[11.5px] text-[#9aa0a6]">Selected</p>
          <p className="mt-0.5 truncate text-[15px] font-medium tracking-[-0.01em]">{row.name}</p>
          <p className="truncate text-[12.5px] text-[#8a9096]">{row.what}</p>

          <div className="mt-4 flex items-center gap-3">
            <Curve row={row} p={p} />
            <dl className="min-w-0 space-y-2 text-[12px]">
              <div>
                <dt className="text-[#9aa0a6]">Starts</dt>
                <dd className="font-mono tabular-nums">{row.start}ms</dd>
              </div>
              <div>
                <dt className="text-[#9aa0a6]">Lasts</dt>
                <dd className="font-mono tabular-nums">{row.duration}ms</dd>
              </div>
              <div>
                <dt className="text-[#9aa0a6]">Easing</dt>
                <dd className="truncate font-mono">{shortEasing(row.easing)}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 flex gap-1 rounded-full bg-[#f2f3f6] p-0.5 text-[12px]">
            {(["css", "framer", "gsap"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`h-7 flex-1 rounded-full transition-[background-color,color] duration-150 ${tab === k ? "bg-white text-[#0B0B0C] shadow-[0_0_0_1px_rgb(0_0_0/0.05),0_1px_2px_rgb(0_0_0/0.08)]" : "text-[#8a9096]"}`}
              >
                {k === "css" ? "CSS" : k === "framer" ? "Framer" : "GSAP"}
              </button>
            ))}
          </div>
          <pre className="mt-3 overflow-hidden rounded-[10px] bg-[#0B0B0C] p-3.5 font-mono text-[11.5px] leading-[1.6] text-[#e8e8e6]">{code}</pre>
          <p className="mt-4 text-[11.5px] text-[#9aa0a6]">Prompt for your agent</p>
          <p className="mt-1 line-clamp-4 text-[12.5px] leading-[1.55] text-[#3f454a]">
            Rebuild the {row.name.toLowerCase()} on our page: {row.what}, start at {row.start}ms, run {row.duration}ms on{" "}
            <span className="font-mono text-[11.5px]">{shortEasing(row.easing)}</span>. Keep a reduced-motion path.
          </p>
          <div className="mt-auto flex h-10 shrink-0 items-center justify-center rounded-full bg-[#0B0B0C] text-[13px] font-medium text-white">
            Copy prompt for Claude Code
          </div>
        </aside>
      </div>
    </div>
  );
}
