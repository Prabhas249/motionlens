import type { Metadata } from "next";
import { BrandMark } from "@/components/brand-mark";
import { BRAND, FRAME_X } from "@/lib/brand";
import { CopyColor } from "./copy-color";

export const metadata: Metadata = {
  title: "Brand kit",
  description: "The MotionLens mark, colours, type and files. Four frames of one dot easing to a stop.",
  alternates: { canonical: "/brand" },
};

const gaps = FRAME_X.slice(1).map((x, i) => x - FRAME_X[i]); // 20, 12, 4

const grounds = [
  { bg: BRAND.paper, fg: BRAND.ink, label: "Ink on paper" },
  { bg: BRAND.blue, fg: BRAND.white, label: "White on blue" },
  { bg: BRAND.ink, fg: BRAND.white, label: "White on ink" },
  { bg: BRAND.white, fg: BRAND.blue, label: "Blue on white", ring: true },
];

const colours = [
  { name: "Lens blue", hex: BRAND.blue, fg: BRAND.white, wide: true },
  { name: "Ink", hex: BRAND.ink, fg: BRAND.white },
  { name: "Paper", hex: BRAND.paper, fg: BRAND.ink },
  { name: "White", hex: BRAND.white, fg: BRAND.ink, ring: true },
];

const files = [
  { file: "mark-ink.svg", what: "Mark, ink", size: "SVG" },
  { file: "mark-white.svg", what: "Mark, white", size: "SVG" },
  { file: "mark-blue.svg", what: "Mark, blue", size: "SVG" },
  { file: "app-icon.svg", what: "App icon", size: "SVG" },
  { file: "app-icon-1024.png", what: "App icon", size: "1024 × 1024" },
  { file: "avatar.png", what: "Profile picture", size: "800 × 800" },
  { file: "avatar-ink.png", what: "Profile picture, ink", size: "800 × 800" },
  { file: "x-header.png", what: "X header", size: "1500 × 500" },
  { file: "linkedin-cover.png", what: "LinkedIn cover", size: "1584 × 396" },
];

const wrap = "mx-auto w-full max-w-[1280px] px-[clamp(20px,4vw,48px)]";
const h2 = "text-balance text-[clamp(30px,4vw,52px)] font-medium leading-[1.04] tracking-[-0.04em]";
const say = "mt-4 max-w-[52ch] text-pretty text-[17px] leading-[1.55] text-[#5d646a]";

export default function BrandPage() {
  return (
    <main className="ml-[calc(50%-50vw)] w-screen bg-white pb-32 text-[#0B0B0C] [color-scheme:light]">
      {/* The trail runs off the page, so the first thing you see is motion, not a sticker. */}
      <section className="relative h-[min(92svh,820px)] min-h-[520px] overflow-hidden bg-[#2A48F0]">
        <BrandMark className="absolute top-[46%] left-[38%] w-[86vw] max-w-none -translate-y-1/2 text-white" />
        <h1 className={`${wrap} absolute inset-x-0 bottom-12 text-[clamp(48px,8vw,120px)] font-medium leading-[0.95] tracking-[-0.055em]`}>
          Brand kit
        </h1>
      </section>

      <div className={wrap}>
        <section className="grid items-center gap-12 pt-[clamp(80px,10vw,150px)] md:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 className={h2}>Four frames, one dot</h2>
            <p className={say}>
              One dot, filmed four times at equal moments as it eases to a stop. The gaps shrink from{" "}
              {gaps.join(" to ")} because it slows down. That change in spacing is what MotionLens reads off
              every animation.
            </p>
          </div>
          <figure className="relative mx-auto w-full max-w-[560px] pt-10 pb-16">
            <BrandMark className="w-full text-[#2A48F0]" />
            <div aria-hidden className="absolute inset-x-0 top-0 font-mono text-[12px] tabular-nums text-[#8a9096]">
              {FRAME_X.map((x, i) => (
                <span key={i} className="absolute -translate-x-1/2" style={{ left: `${((x + 10) / 56) * 100}%` }}>
                  {Math.round((i / (FRAME_X.length - 1)) * 100)}ms
                </span>
              ))}
            </div>
            <figcaption className="absolute inset-x-0 bottom-0 font-mono text-[12px] tabular-nums text-[#0B0B0C]">
              {gaps.map((g, i) => (
                <span
                  key={i}
                  className="absolute -translate-x-1/2"
                  style={{ left: `${((FRAME_X[i] + FRAME_X[i + 1]) / 2 + 10) / 56 * 100}%` }}
                >
                  {g}
                </span>
              ))}
            </figcaption>
          </figure>
        </section>

        <section className="pt-[clamp(80px,10vw,150px)]">
          <h2 className={h2}>The name sits beside it</h2>
          <p className={say}>Geist at medium weight, set tight. One word, capital M and L.</p>
          <div className="mt-11 grid gap-3.5 md:grid-cols-[1.4fr_1fr]">
            <div className="grid min-h-[300px] place-items-center overflow-hidden rounded-[26px] bg-[#F4F3EF]">
              <span className="inline-flex items-center gap-[0.32em] text-[clamp(40px,6vw,84px)] font-medium tracking-[-0.045em]">
                <BrandMark className="w-[1.15em]" />
                MotionLens
              </span>
            </div>
            <div className="relative grid min-h-[300px] place-items-center rounded-[26px] bg-[#F4F3EF]">
              <div className="flex items-end gap-8">
                {[64, 32, 20, 14].map((s) => (
                  <BrandMark key={s} style={{ width: s }} />
                ))}
              </div>
              <small className="absolute bottom-5 left-6 text-[14px] text-[#5d646a]">Holds its shape down to 14 pixels</small>
            </div>
          </div>
        </section>

        <section className="pt-[clamp(80px,10vw,150px)]">
          <h2 className={h2}>On any ground, in one colour</h2>
          <div className="mt-11 grid gap-3.5 sm:grid-cols-2">
            {grounds.map((g) => (
              <div
                key={g.label}
                className="relative grid min-h-[280px] place-items-center rounded-[26px]"
                style={{ background: g.bg, color: g.fg, boxShadow: g.ring ? "inset 0 0 0 1px rgb(0 0 0 / 0.08)" : undefined }}
              >
                <span className="inline-flex items-center gap-3 text-[30px] font-medium tracking-[-0.04em]">
                  <BrandMark className="w-[54px]" />
                  MotionLens
                </span>
                <small className="absolute bottom-5 left-6 text-[14px] opacity-70">{g.label}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="pt-[clamp(80px,10vw,150px)]">
          <h2 className={h2}>Blue, and a lot of calm around it</h2>
          <p className={say}>
            Pages stay white or ink with black buttons, so the one blue thing is the first thing you see. Small text
            on blue is white. Press a colour to copy it.
          </p>
          <div className="mt-11 grid grid-cols-2 gap-3.5 md:grid-cols-[2.4fr_1fr_1fr_1fr]">
            {colours.map((c) => (
              <CopyColor key={c.hex} {...c} />
            ))}
          </div>
        </section>

        <section className="pt-[clamp(80px,10vw,150px)]">
          <p className="text-[clamp(64px,11vw,168px)] font-medium leading-[0.9] tracking-[-0.06em]">Geist</p>
          <div className="mt-10 grid gap-8 border-t border-[#e6e4de] pt-6 md:grid-cols-3">
            <p className="text-[22px] font-medium leading-[1.2] tracking-[-0.025em]">Headlines: 500, set tight, two lines at most.</p>
            <p className="text-[16px] leading-[1.55]">Text: 400 at 16 pixels. Short, plain sentences. Say what a thing does and stop.</p>
            <p className="font-mono text-[14px] leading-[1.6] tabular-nums">
              Numbers are measured, in Geist Mono:
              <br />
              420ms · cubic-bezier(.23, 1, .32, 1) · 60ms stagger
            </p>
          </div>
        </section>

        <section className="pt-[clamp(80px,10vw,150px)]">
          <h2 className={h2}>It moves by playing its frames</h2>
          <p className={say}>
            The frames light up in turn, oldest first. Use it while an analysis is running. It never spins.
          </p>
          <div className="mt-11 grid gap-3.5 sm:grid-cols-2">
            <div className="grid min-h-[300px] place-items-center rounded-[26px] bg-[#0B0B0C] text-white">
              <BrandMark playing className="w-[180px]" />
            </div>
            <div className="grid min-h-[300px] place-items-center rounded-[26px] bg-[#2A48F0] text-white">
              <BrandMark playing className="w-[180px]" />
            </div>
          </div>
        </section>

        <section className="pt-[clamp(80px,10vw,150px)]">
          <h2 className={h2}>Files</h2>
          <p className={say}>Every file is drawn from the same numbers in the code, so they always match.</p>
          <ul className="mt-11 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {files.map((f) => (
              <li key={f.file} className="border-t border-[#e6e4de]">
                <a
                  href={`/brand/${f.file}`}
                  download
                  className="flex items-baseline justify-between gap-4 py-4 text-[15px] transition-[color] duration-100 hover:text-[#2A48F0]"
                >
                  <span className="font-medium">{f.what}</span>
                  <span className="font-mono text-[12px] tabular-nums text-[#8a9096]">{f.size}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
