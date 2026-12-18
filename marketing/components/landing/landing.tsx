import type * as React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { siteConfig } from "@marketing/lib/config";
import { LINEAR_SAMPLE, shortEasing } from "@marketing/lib/linear-sample";
import { AppWindow } from "./app-window";
import { Plate } from "./plate";
import { UrlForm } from "./url-form";
import { ClipCard, CopyCommand, type Clip } from "./client-bits";
import { CodeWindow } from "./code-window";

export const GITHUB = "https://github.com/Prabhas249/motionlens";

const wrap = "mx-auto w-full max-w-[1200px] px-[clamp(20px,4vw,40px)]";
const h2 = "text-balance text-[clamp(32px,4.4vw,54px)] font-medium leading-[1.04] tracking-[-0.04em]";
const say = "mt-5 max-w-[54ch] text-pretty text-[17px] leading-[1.6] text-[#5d646a]";
const gap = "pt-[clamp(96px,12vw,168px)]";

/* ───────────────────────── hero ───────────────────────── */

const AGENTS = [
  { id: "claude", name: "Claude Code" },
  { id: "cursor", name: "Cursor" },
  { id: "openai", name: "Codex" },
  { id: "windsurf", name: "Windsurf" },
  { id: "githubcopilot", name: "GitHub Copilot" },
  { id: "zedindustries", name: "Zed" },
];

/** Real npm downloads of the MCP server over the last month; hidden if npm doesn't answer. */
async function mcpDownloads(): Promise<number | null> {
  try {
    const r = await fetch("https://api.npmjs.org/downloads/point/last-month/motionlens-mcp", { next: { revalidate: 86400 } });
    if (!r.ok) return null;
    const j = (await r.json()) as { downloads?: number };
    return typeof j.downloads === "number" && j.downloads > 0 ? j.downloads : null;
  } catch {
    return null;
  }
}

export async function Hero() {
  const downloads = await mcpDownloads();
  return (
    <section id="hero" className="overflow-x-clip pt-[clamp(32px,4.5vw,64px)]">
      <div className={`${wrap} flex flex-col items-center text-center`}>
        <ul aria-label="Works with" className="mb-7 flex flex-wrap justify-center gap-2">
          {AGENTS.map((a) => (
            <li
              key={a.id}
              title={a.name}
              className="grid size-10 place-items-center rounded-[11px] bg-white shadow-[0_0_0_1px_rgb(15_23_80/0.08),0_1px_2px_rgb(15_23_80/0.06)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/agents/${a.id}.svg`} alt={a.name} className="size-[18px] opacity-80" />
            </li>
          ))}
        </ul>
        {downloads ? (
          <p className="-mt-3 mb-7 text-[13px] text-[#8a9096]">
            Works in your editor. The MCP server was downloaded{" "}
            <span className="tabular-nums text-[#0B0B0C]">{downloads.toLocaleString("en-US")}</span> times last month.
          </p>
        ) : null}
        <h1 className="text-balance text-[clamp(38px,5vw,68px)] font-medium leading-[1] tracking-[-0.05em]">
          Every animation, measured.
          <span className="block text-[#9aa0a6]">Exact timings for your AI agent.</span>
        </h1>
        <p className="mt-6 max-w-[56ch] text-pretty text-[clamp(16px,1.4vw,18px)] leading-[1.6] text-[#5d646a]">
          Paste a page. MotionLens films it while reading every duration, delay and easing from the code that runs it,
          then hands Claude Code, Cursor or any agent a spec and code to build from.
        </p>
        <UrlForm className="mt-8" />
      </div>

      {/* The place: Muybridge's gallop, and the app stands in it. */}
      <div className="relative mt-[clamp(24px,3vw,40px)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 [mask-image:linear-gradient(to_bottom,transparent,black_9%,black_78%,transparent)]">
          <Plate className="max-sm:-ml-[45%] max-sm:w-[190%]" />
        </div>
        <div className="relative mx-auto w-full max-w-[1280px] px-[clamp(12px,3vw,40px)] pt-[clamp(140px,11vw,170px)]">
          <AppWindow />
          <p className="mx-auto mt-6 max-w-[64ch] text-pretty text-center text-[14px] leading-[1.6] text-[#5d646a]">
            A real run on {LINEAR_SAMPLE.site}: its own page load, and the {LINEAR_SAMPLE.measured} animations MotionLens read
            while it played. In 1878 Muybridge filmed a horse 1/25 of a second at a time to see how it moves. We do it for
            interfaces.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── two ways in ───────────────────────── */

/* A frame of Muybridge's plate, and a piece of the product standing in it. */
function Scene({ frame, children, className = "" }: { frame: number; children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative isolate overflow-hidden rounded-[24px] bg-[#eef1fa] ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/landing/frames/${String(frame).padStart(2, "0")}.webp`}
        alt=""
        loading="lazy"
        className="absolute inset-0 -z-10 size-full object-cover"
      />
      {children}
    </div>
  );
}

const MEASURED = [0, 2, 4, 5, 6, 7].map((i) => LINEAR_SAMPLE.rows[i]);

export function TwoWays() {
  return (
    <section id="how" className={`${wrap} ${gap}`}>
      <h2 className={h2}>
        Point it at anything that moves.
        <span className="block text-[#9aa0a6]">It tells you what is exact and what is a guess.</span>
      </h2>
      <div className="mt-14 grid grid-cols-1 gap-5 lg:grid-cols-[1.25fr_1fr]">
        <article className="min-w-0">
          <Scene frame={5} className="h-[clamp(360px,34vw,440px)] p-[clamp(16px,3vw,36px)] pb-0">
            <div className="h-full overflow-hidden rounded-t-[14px] bg-white shadow-[0_0_0_1px_rgb(15_23_80/0.08),0_30px_70px_-30px_rgb(15_23_80/0.6)]">
              <div className="flex items-center justify-between border-b border-[#eef0f4] px-5 py-3.5">
                <p className="text-[14px] font-medium">Measured from the page</p>
                <span className="rounded-full bg-[#eaf7ef] px-2.5 py-0.5 text-[11.5px] text-[#1f7a46]">Exact</span>
              </div>
              <table className="w-full text-left text-[13px]">
                <thead className="text-[11.5px] text-[#9aa0a6]">
                  <tr>
                    <th className="py-2.5 pl-5 font-normal">Element</th>
                    <th className="py-2.5 font-normal">Starts</th>
                    <th className="py-2.5 font-normal">Lasts</th>
                    <th className="py-2.5 pr-5 font-normal max-sm:hidden">Easing</th>
                  </tr>
                </thead>
                <tbody>
                  {MEASURED.map((r) => (
                    <tr key={r.name} className="border-t border-[#f1f2f5]">
                      <td className="py-3 pl-5">
                        <p className="font-medium">{r.name}</p>
                      </td>
                      <td className="py-3 font-mono tabular-nums">{r.start}ms</td>
                      <td className="py-3 font-mono tabular-nums">{r.duration}ms</td>
                      <td className="py-3 pr-5 font-mono text-[12px] text-[#5d646a] max-sm:hidden">{shortEasing(r.easing)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Scene>
          <h3 className="mt-6 text-[20px] font-medium tracking-[-0.02em]">Paste a link. Exact numbers.</h3>
          <p className="mt-2 max-w-[52ch] text-[15px] leading-[1.6] text-[#5d646a]">
            A real browser opens the page and reads what it runs while it plays: CSS animations, transitions, the Web
            Animations API and styles scripts change frame by frame. Load, scroll, hover or click.
          </p>
        </article>

        <article className="min-w-0">
          <Scene frame={7} className="flex h-[clamp(360px,34vw,440px)] items-end justify-center p-[clamp(16px,3vw,36px)] pb-0">
            <div className="flex h-[92%] w-full max-w-[380px] flex-col overflow-hidden rounded-t-[14px] bg-white shadow-[0_0_0_1px_rgb(15_23_80/0.08),0_30px_70px_-30px_rgb(15_23_80/0.6)]">
              <div className="flex items-center justify-between border-b border-[#eef0f4] px-4 py-3">
                <p className="truncate text-[13px] font-medium">map-reveal.mp4</p>
                <span className="shrink-0 rounded-full bg-[#fff4e0] px-2.5 py-0.5 text-[11.5px] text-[#9a5b00]">Estimated</span>
              </div>
              <div className="flex min-h-0 flex-1 gap-4 p-4">
                <video
                  src="/examples/ex04.mp4"
                  poster="/examples/ex04.jpg"
                  autoPlay
                  muted
                  loop
                  playsInline
                  aria-label="Screen recording: a map pulls back to reveal friends dropping in"
                  className="aspect-[9/19] w-[112px] shrink-0 self-start rounded-[10px] bg-[#f2f3f6] object-cover"
                />
                <div className="min-w-0 text-[13px]">
                  <p className="font-medium leading-[1.4]">Map pulls back to reveal friends dropping in</p>
                  <p className="mt-1 text-[12px] text-[#8a9096]">by @60fpsdesign</p>
                  <p className="mt-4 text-[12.5px] leading-[1.5] text-[#5d646a]">
                    Every timing from a film is marked <span className="font-mono text-[#0B0B0C]">≈</span>, and each run says how
                    confident it is and what it could not see.
                  </p>
                </div>
              </div>
            </div>
          </Scene>
          <h3 className="mt-6 text-[20px] font-medium tracking-[-0.02em]">Drop a recording. Careful estimates.</h3>
          <p className="mt-2 max-w-[52ch] text-[15px] leading-[1.6] text-[#5d646a]">
            For apps and prototypes you can&apos;t link to. A model watches the film, writes the timings it sees and says
            how sure it is. Up to 30 seconds.
          </p>
        </article>
      </div>
    </section>
  );
}

/* ───────────────────────── examples ───────────────────────── */

export function Examples() {
  const clips = (siteConfig.examplesSection.examples as Clip[]).slice(0, 6);
  return (
    <section id="examples" className={`${wrap} ${gap}`}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h2 className={h2}>
            Measured from real products.
            <span className="block text-[#9aa0a6]">Motion people bookmark, ready to rebuild.</span>
          </h2>
        </div>
        <Link
          href="/animations"
          className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[15px] font-medium shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] transition-[background-color,transform] duration-150 ease-out hover:bg-[#F4F3EF] active:scale-[0.96]"
        >
          Open the gallery
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3">
        {clips.map((c) => (
          <ClipCard key={c.id} clip={c} />
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────── code ───────────────────────── */

export function Code() {
  return (
    <section className={`${wrap} ${gap}`}>
      <h2 className={h2}>
        Code with the measured numbers in it.
        <span className="block text-[#9aa0a6]">Five targets, and export is free.</span>
      </h2>
      <Scene frame={10} className="mt-14 p-[clamp(14px,4vw,56px)]">
        <div className="mx-auto max-w-[820px]">
          <CodeWindow />
        </div>
      </Scene>
      <p className="mt-6 max-w-[64ch] text-[15px] leading-[1.6] text-[#5d646a]">
        This is linear.app&apos;s headline: 8 lines, {LINEAR_SAMPLE.rows[0].duration}ms each,{" "}
        {LINEAR_SAMPLE.rows[0].stagger!.gap}ms apart, on the curve Linear wrote. Every export keeps a reduced-motion path.
      </p>
    </section>
  );
}

/* ───────────────────────── editor ───────────────────────── */

const MCP = `claude mcp add --transport http motionlens https://motionlens.dev/api/mcp \\
  --header "Authorization: Bearer YOUR_API_KEY"`;

function Terminal() {
  const r = LINEAR_SAMPLE.rows;
  return (
    <div className="overflow-hidden rounded-[14px] bg-[#0d0e11] font-mono text-[12.5px] leading-[1.75] text-[#d9dadc] shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_30px_80px_-30px_rgb(10_20_80/0.7)] max-sm:text-[11px]">
      <div className="flex items-center gap-1.5 border-b border-white/[0.07] px-4 py-3">
        <i className="size-[10px] rounded-full bg-white/15" />
        <i className="size-[10px] rounded-full bg-white/15" />
        <i className="size-[10px] rounded-full bg-white/15" />
        <span className="ml-3 text-[11.5px] text-white/40">claude · ~/site</span>
      </div>
      <div className="space-y-3 px-4 py-4">
        <p>
          <span className="text-white/40">&gt;</span> <span className="text-white">measure the hero on linear.app and rebuild it in our landing page</span>
        </p>
        <div>
          <p>
            <span className="text-[#8fa2ff]">⏺</span> <span className="text-white">motionlens · analyze_url</span>
            <span className="text-white/45">(url: &quot;https://linear.app&quot;, interaction: &quot;load&quot;)</span>
          </p>
          <p className="pl-4 text-white/55">⎿ {LINEAR_SAMPLE.measured} animations read from the running page</p>
        </div>
        <div>
          <p>
            <span className="text-[#8fa2ff]">⏺</span> <span className="text-white">Using the measured timings:</span>
          </p>
          {[r[0], r[2], r[4], r[7]].map((x) => (
            <p key={x.name} className="grid grid-cols-[1fr_auto] gap-4 pl-4 text-white/60">
              <span className="truncate">{x.name}</span>
              <span className="tabular-nums">
                {x.start}+{x.duration}ms <span className="text-[#8fa2ff]">{shortEasing(x.easing)}</span>
              </span>
            </p>
          ))}
        </div>
        <p>
          <span className="text-[#7fd49b]">⏺</span> <span className="text-white">Update</span>
          <span className="text-white/45">(app/page.tsx, app/globals.css)</span>
        </p>
      </div>
    </div>
  );
}

export function Editor() {
  return (
    <section id="agents" className={`${wrap} ${gap}`}>
      <h2 className={h2}>
        Ask from your editor.
        <span className="block text-[#9aa0a6]">Your agent measures, then builds.</span>
      </h2>
      <div className="mt-14 grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Scene frame={2} className="min-w-0 p-[clamp(14px,3.5vw,44px)]">
          <Terminal />
        </Scene>
        <div className="min-w-0 space-y-5 lg:pt-4">
          <p className="text-[17px] leading-[1.6] text-[#5d646a]">
            MotionLens is an MCP server. Claude Code, Cursor, Windsurf, Codex and any other MCP client can measure a page,
            read a clip or open an earlier run, then write the motion with the real numbers.
          </p>
          <CopyCommand label="Claude Code" command={MCP} />
          <ul className="grid grid-cols-2 gap-2 text-[13px]">
            {["analyze_url", "analyze_clip", "get_analysis", "list_analyses"].map((t) => (
              <li key={t} className="rounded-[10px] bg-[#f4f5f8] px-3 py-2 font-mono">
                {t}
              </li>
            ))}
          </ul>
          <Link href="/docs#mcp" className="inline-flex items-center gap-1 text-[15px] font-medium text-[#2A48F0] hover:underline">
            Set up in a minute
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── open source ───────────────────────── */

export async function OpenSource() {
  const downloads = await mcpDownloads();
  const facts = [
    { k: "MIT", v: "Licence. The hosted app runs the same code." },
    { k: "4", v: "MCP tools your agent can call." },
    { k: "4", v: "Model providers: Gemini, Claude, OpenAI, OpenRouter." },
    ...(downloads ? [{ k: downloads.toLocaleString("en-US"), v: "npm downloads of the MCP server last month." }] : []),
  ];
  return (
    <section className={`${wrap} ${gap}`}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h2 className={h2}>
          Open source.
          <span className="block text-[#9aa0a6]">Check how every number was made.</span>
        </h2>
        <a
          href={GITHUB}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[#0B0B0C] px-5 text-[15px] font-medium text-white transition-transform duration-150 ease-out active:scale-[0.96]"
        >
          View on GitHub
          <ArrowUpRight className="size-4" aria-hidden />
        </a>
      </div>
      <dl className="mt-12 grid grid-cols-2 border-t border-[#e8e9ee] md:grid-cols-4">
        {facts.map((f, i) => (
          <div key={i} className="border-b border-[#e8e9ee] py-6 pr-6 md:border-b-0">
            <dt className="text-[clamp(32px,3.4vw,44px)] font-medium tracking-[-0.04em] tabular-nums">{f.k}</dt>
            <dd className="mt-1 max-w-[24ch] text-[14px] leading-[1.5] text-[#5d646a]">{f.v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ───────────────────────── pricing ───────────────────────── */

type Plan = { name: string; price: string; description: string; features: string[] };

export function Pricing() {
  const paid = siteConfig.pricing.pricingItems.filter((p) => p.name === "Pro" || p.name === "Studio") as unknown as Plan[];
  const plans: (Plan & { dark?: boolean; cta: string; href: string })[] = [
    {
      name: "Free",
      price: "$0",
      description: "Try it now, no account",
      features: ["A few runs a day, no account", "Runs saved in your browser", "Measure live pages and recordings", "Code export, always free"],
      cta: "Start measuring",
      href: "/dashboard",
    },
    ...paid.map((p) => ({ ...p, dark: p.name === "Pro", cta: `Get ${p.name}`, href: "/settings/billing" })),
  ];
  return (
    <section id="pricing" className={`${wrap} ${gap}`}>
      <h2 className={h2}>
        Start free.
        <span className="block text-[#9aa0a6]">Pay when you measure a lot.</span>
      </h2>
      <p className={say}>A standard analysis is 2 credits, a precision one is 3. Code export never costs anything.</p>
      <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-3">
        {plans.map((p) => (
          <article
            key={p.name}
            className={`relative isolate flex flex-col overflow-hidden rounded-[24px] p-8 ${
              p.dark
                ? "bg-[#1d33b8] text-white shadow-[0_30px_70px_-30px_rgb(29_51_184/0.7)]"
                : "bg-white shadow-[0_0_0_1px_rgb(15_23_80/0.08),0_1px_2px_rgb(15_23_80/0.04)]"
            }`}
          >
            {p.dark && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/landing/frames/04.webp" alt="" loading="lazy" className="absolute inset-0 -z-10 size-full object-cover opacity-[0.16] mix-blend-luminosity" />
            )}
            <h3 className="text-[17px] font-medium">{p.name}</h3>
            <p className={`text-[14px] ${p.dark ? "text-white/60" : "text-[#5d646a]"}`}>{p.description}</p>
            <p className="mt-6 text-[44px] font-medium tracking-[-0.04em] tabular-nums">
              {p.price}
              {p.price !== "$0" && <span className={`text-[15px] tracking-normal ${p.dark ? "text-white/60" : "text-[#5d646a]"}`}> /month</span>}
            </p>
            <ul className={`mt-6 mb-8 space-y-2.5 text-[14px] ${p.dark ? "text-white/80" : "text-[#3f454a]"}`}>
              {p.features.slice(0, 5).map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <Link
              href={p.href}
              className={`mt-auto inline-flex h-11 items-center justify-center rounded-full text-[15px] font-medium transition-transform duration-150 ease-out active:scale-[0.96] ${
                p.dark ? "bg-white text-[#1d33b8]" : "bg-[#0B0B0C] text-white"
              }`}
            >
              {p.cta}
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────── faq ───────────────────────── */

const FAQ = [
  {
    q: "Do I need an account?",
    a: "No. Paste a page and press Measure. Runs without an account are free, a few a day, and saved in your browser. Sign in with Google to keep your history everywhere and use MotionLens from your editor.",
  },
  {
    q: "How exact are the numbers?",
    a: "From a link, they are the values the browser was running: durations, delays, easings, stagger and loops, read while the page plays. From a recording, a model estimates them from the frames and marks how confident it is.",
  },
  {
    q: "What can it read on a live page?",
    a: "CSS animations and transitions, the Web Animations API, and styles that scripts change frame by frame (libraries like GSAP and Framer Motion end up here). It can film the page loading, scrolling, or a hover or click on an element you name.",
  },
  {
    q: "Which agents does it work with?",
    a: "Anything that speaks MCP: Claude Code, Cursor, Windsurf, Codex and others. You can also copy the spec or the code from the app into any chat.",
  },
  {
    q: "Is it really open source?",
    a: "Yes, MIT licensed. The hosted app at motionlens.dev runs the same code, so you can check how any number was produced.",
  },
];

export function Faq() {
  return (
    <section id="faq" className={`${wrap} ${gap} grid grid-cols-1 gap-10 md:grid-cols-[0.8fr_1.2fr]`}>
      <h2 className={h2}>Questions</h2>
      <div className="divide-y divide-[#e6e4de] border-y border-[#e6e4de]">
        {FAQ.map((f) => (
          <details key={f.q} className="group py-5 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[17px] font-medium">
              {f.q}
              <span aria-hidden className="text-[22px] leading-none text-[#8a9096] transition-transform duration-200 ease-out group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="mt-3 max-w-[60ch] text-[15px] leading-[1.65] text-[#5d646a]">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────── closing ───────────────────────── */

export function Closing() {
  return (
    <section className={`${wrap} ${gap}`}>
      <div className="grid grid-cols-1 items-center gap-10 overflow-hidden rounded-[32px] bg-[#eef1fa] p-[clamp(24px,5vw,64px)] md:grid-cols-[1fr_0.9fr]">
        <div className="min-w-0">
          <h2 className="text-balance text-[clamp(36px,4.6vw,60px)] font-medium leading-[1.02] tracking-[-0.05em]">
            Measure your first animation.
            <span className="block text-[#1d33b8]/45">It takes about a minute.</span>
          </h2>
          <UrlForm className="mt-9" />
        </div>
        {/* Frame 12 of the plate: the horse at rest, the stride measured. */}
        <figure className="min-w-0">
          <div
            role="img"
            aria-label="Frame 12 of Muybridge's plate: the horse standing still."
            className="aspect-[1332/855] w-full rounded-[14px] bg-no-repeat shadow-[0_0_0_1px_rgb(29_51_184/0.12)]"
            style={{ backgroundImage: "url(/landing/plate-wide.webp)", backgroundSize: "426.5% 329.4%", backgroundPosition: "98.38% 96.5%" }}
          />
          <figcaption className="mt-3 text-[13px] text-[#5d646a]">Frame 12 of the plate: the horse at rest.</figcaption>
        </figure>
      </div>
    </section>
  );
}
