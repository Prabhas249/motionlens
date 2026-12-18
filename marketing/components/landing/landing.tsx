import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { siteConfig } from "@marketing/lib/config";
import { LINEAR_SAMPLE, shortEasing } from "@marketing/lib/linear-sample";
import { AppWindow } from "./app-window";
import { Plate } from "./plate";
import { UrlForm } from "./url-form";
import { ClipCard, CopyCommand, type Clip } from "./client-bits";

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

const example = LINEAR_SAMPLE.rows[4];

export function TwoWays() {
  return (
    <section id="how" className={`${wrap} ${gap}`}>
      <h2 className={h2}>Two ways in, and it tells you which is which</h2>
      <p className={say}>
        A live page gives exact numbers. A recording gives a careful estimate. MotionLens never mixes the two up.
      </p>
      <div className="mt-12 grid gap-4 md:grid-cols-2">
        <article className="flex flex-col rounded-[26px] bg-[#F4F3EF] p-[clamp(24px,3vw,40px)]">
          <h3 className="text-[22px] font-medium tracking-[-0.025em]">Paste a link. Exact.</h3>
          <p className="mt-3 max-w-[46ch] text-[15px] leading-[1.6] text-[#5d646a]">
            We open the page in a real browser and read what it runs while it plays: CSS animations, transitions, the
            Web Animations API and script-driven styles. Load, scroll, hover or click.
          </p>
          <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-[16px] bg-[#e6e4de] text-[14px] [&>div]:bg-white [&>div]:px-4 [&>div]:py-3">
            <div className="col-span-2">
              <dt className="text-[12px] text-[#8a9096]">{LINEAR_SAMPLE.site}</dt>
              <dd className="font-medium">{example.name}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#8a9096]">Starts</dt>
              <dd className="font-mono tabular-nums">{example.start}ms</dd>
            </div>
            <div>
              <dt className="text-[12px] text-[#8a9096]">Lasts</dt>
              <dd className="font-mono tabular-nums">{example.duration}ms</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[12px] text-[#8a9096]">Easing</dt>
              <dd className="font-mono">{example.easing}</dd>
            </div>
          </dl>
        </article>

        <article className="flex flex-col rounded-[26px] bg-[#F4F3EF] p-[clamp(24px,3vw,40px)]">
          <h3 className="text-[22px] font-medium tracking-[-0.025em]">Drop a recording. Estimated.</h3>
          <p className="mt-3 max-w-[46ch] text-[15px] leading-[1.6] text-[#5d646a]">
            For apps and prototypes you can&apos;t link to. A model watches the film frame by frame, writes the timings it
            sees and says how sure it is. Up to 30 seconds.
          </p>
          <div className="mt-8 flex items-end gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/examples/ex04.jpg" alt="" className="h-[180px] w-[144px] rounded-[14px] object-cover" />
            <div className="pb-1 text-[14px]">
              <span className="inline-block rounded-full bg-emerald-500/10 px-2 py-0.5 text-[12px] text-emerald-700">
                High confidence
              </span>
              <p className="mt-2 max-w-[24ch] leading-[1.45]">Map pulls back to reveal friends dropping in</p>
              <p className="text-[13px] text-[#8a9096]">a screen recording</p>
            </div>
          </div>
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
          <h2 className={h2}>Measured from real products</h2>
          <p className={say}>Motion people bookmark, turned into specs an agent can rebuild.</p>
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

const head = LINEAR_SAMPLE.rows[0];
const CSS = `/* ${LINEAR_SAMPLE.site}, headline: measured, not guessed */
.title-line {
  animation: rise ${head.duration}ms ${head.easing} both;
  animation-delay: calc(${head.start}ms + var(--i) * ${head.stagger!.gap}ms);
}

@keyframes rise {
  from { opacity: 0; transform: translateY(20%); }
}

@media (prefers-reduced-motion: reduce) {
  .title-line { animation-name: fade; }
  @keyframes fade { from { opacity: 0; } }
}`;

export function Code() {
  return (
    <section className={`${wrap} ${gap} grid grid-cols-1 items-center gap-12 md:grid-cols-[0.9fr_1.1fr]`}>
      <div>
        <h2 className={h2}>Code with the measured numbers in it</h2>
        <p className={say}>
          Every analysis exports Framer Motion, CSS, GSAP, Tailwind or React Native, plus a prompt your agent can follow.
          The numbers come from the measurement, so nothing drifts. Code export is free.
        </p>
        <ul className="mt-8 space-y-2 text-[15px]">
          <li>
            <span className="font-mono text-[13px] text-[#2A48F0]">{shortEasing(head.easing)}</span>{" "}
            <span className="text-[#5d646a]">easing, as Linear wrote it</span>
          </li>
          <li>
            <span className="font-mono text-[13px] text-[#2A48F0]">{head.stagger!.gap}ms</span>{" "}
            <span className="text-[#5d646a]">between each of the {head.stagger!.count} lines</span>
          </li>
          <li>
            <span className="font-mono text-[13px] text-[#2A48F0]">reduced motion</span>{" "}
            <span className="text-[#5d646a]">keeps the fade, drops the movement</span>
          </li>
        </ul>
      </div>
      <div className="overflow-hidden rounded-[18px] bg-[#0B0B0C] shadow-[0_24px_60px_-24px_rgb(0_0_0/0.45)]">
        <div className="border-b border-white/10 px-5 py-3 font-mono text-[12px] text-white/55">headline.css</div>
        <pre className="overflow-x-auto px-5 py-5 font-mono text-[13px] leading-[1.75] text-[#e8e8e6]">{CSS}</pre>
      </div>
    </section>
  );
}

/* ───────────────────────── editor ───────────────────────── */

const MCP = `claude mcp add --transport http motionlens https://motionlens.dev/api/mcp \\
  --header "Authorization: Bearer YOUR_API_KEY"`;

export function Editor() {
  return (
    <section id="agents" className={`${wrap} ${gap} grid grid-cols-1 items-center gap-12 md:grid-cols-[1.1fr_0.9fr]`}>
      <div className="order-2 min-w-0 space-y-4 md:order-1">
        <CopyCommand label="Claude Code" command={MCP} />
        <div className="rounded-[14px] bg-[#F4F3EF] px-5 py-4 text-[15px] leading-[1.55]">
          <span className="text-[#8a9096]">You:</span> measure the hero on linear.app and rebuild it in our landing page
          with the same timing.
        </div>
      </div>
      <div className="order-1 md:order-2">
        <h2 className={h2}>Ask from your editor</h2>
        <p className={say}>
          MotionLens is an MCP server, so Claude Code, Cursor, Windsurf and Codex can call it directly: measure a page,
          read a clip, open an earlier analysis. Make a key in the app, paste one command.
        </p>
        <Link href="/docs" className="mt-6 inline-flex items-center gap-1 text-[15px] font-medium text-[#2A48F0] hover:underline">
          Set up guide
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}

/* ───────────────────────── open source ───────────────────────── */

export function OpenSource() {
  return (
    <section className={`${wrap} ${gap}`}>
      <div className="grid grid-cols-1 gap-10 rounded-[32px] bg-[#0B0B0C] p-[clamp(28px,5vw,64px)] text-white md:grid-cols-[1.2fr_0.8fr] md:items-end">
        <div>
          <h2 className={h2}>Open source, MIT</h2>
          <p className="mt-5 max-w-[52ch] text-pretty text-[17px] leading-[1.6] text-white/65">
            The recorder, the engine and the MCP server live in one public repo. Read exactly how a number was measured,
            send a fix, or run the whole thing on your own model keys.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 md:justify-end">
          <a
            href={GITHUB}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium text-[#0B0B0C] transition-transform duration-150 ease-out active:scale-[0.96]"
          >
            View on GitHub
            <ArrowUpRight className="size-4" aria-hidden />
          </a>
        </div>
      </div>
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
      features: ["5 credits to start", "Measure live pages and recordings", "Code export, always free", "Sign in to keep your history"],
      cta: "Start measuring",
      href: "/dashboard",
    },
    ...paid.map((p) => ({ ...p, dark: p.name === "Pro", cta: `Get ${p.name}`, href: "/settings/billing" })),
  ];
  return (
    <section id="pricing" className={`${wrap} ${gap}`}>
      <h2 className={h2}>Start free. Pay when you use it a lot.</h2>
      <p className={say}>A standard analysis is 2 credits, a precision one is 3. Code export never costs anything.</p>
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {plans.map((p) => (
          <article
            key={p.name}
            className={`flex flex-col rounded-[26px] p-8 ${p.dark ? "bg-[#0B0B0C] text-white" : "bg-[#F4F3EF]"}`}
          >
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
                p.dark ? "bg-white text-[#0B0B0C]" : "bg-[#0B0B0C] text-white"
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
    a: "No. Paste a page and press Measure. You get 5 free credits as a guest. Sign in with Google when you want to keep your history or use MotionLens from your editor.",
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
