import type { Metadata } from "next";
import { BrandMark } from "@/components/brand-mark";
import { BOUNCE, BRAND, ballAt } from "@/lib/brand";
import { CopyColor } from "./copy-color";

export const metadata: Metadata = {
  title: "Brand kit",
  description: "The MotionLens mark, colours, type and files. The mark is a bouncing ball whose path is a lowercase m.",
  alternates: { canonical: "/brand" },
};

// A point of the mark's 64-unit box as a position inside its figure (see lib/brand.ts).
const g = (x: number, y: number) => ({ left: `${(x / 64) * 100}%`, top: `${(y / 64) * 100}%` });
const DROP = ballAt(0);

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
      {/* The mark at full scale, so the first thing you see is the bounce itself. */}
      <section className="relative h-[min(92svh,820px)] min-h-[520px] overflow-hidden bg-[#2A48F0]">
        <BrandMark className="absolute top-[8%] right-[4vw] h-[84%] w-auto text-white" />
        <h1 className={`${wrap} absolute inset-x-0 bottom-12 text-[clamp(48px,8vw,120px)] font-medium leading-[0.95] tracking-[-0.055em]`}>
          Brand kit
        </h1>
      </section>

      <div className={wrap}>
        <section className="grid items-center gap-12 pt-[clamp(80px,10vw,150px)] md:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 className={h2}>A bouncing ball draws our m</h2>
            <p className={say}>
              Drop a ball and let it bounce twice. Its path is a lowercase m: the drop is the stem, the two bounces are
              the arches, and the three times it touches the ground are the feet. Then it hops once more and rests as the
              full stop.
            </p>
            <p className={say}>
              Nothing is drawn by hand. It is real gravity, and every bounce keeps {Math.round(BOUNCE.keep * 100)}% of its
              speed, so the second arch is lower than the first. The bouncing ball is the first exercise every animator
              does, because it teaches timing and spacing. Those are the two things MotionLens measures.
            </p>
          </div>
          <figure className="relative mx-auto aspect-square w-full max-w-[440px] font-mono text-[12px] tabular-nums text-[#8a9096]">
            <BrandMark className="absolute inset-0 size-full text-[#2A48F0]" />
            <span className="absolute -translate-x-1/2 -translate-y-[calc(100%+30px)]" style={g(DROP[0], DROP[1])}>dropped</span>
            <span className="absolute -translate-x-1/2 translate-y-6" style={g(BOUNCE.x1, BOUNCE.ground)}>at rest</span>
            <figcaption className="absolute inset-x-0 -bottom-2 text-center text-[#0B0B0C]">
              g = 1 · each bounce keeps {BOUNCE.keep} of its speed
            </figcaption>
          </figure>
        </section>

        <section className="pt-[clamp(80px,10vw,150px)]">
          <h2 className={h2}>The name sits beside it</h2>
          <p className={say}>Geist at medium weight, set tight. One word, capital M and L.</p>
          <div className="mt-11 grid gap-3.5 md:grid-cols-[1.4fr_1fr]">
            <div className="grid min-h-[300px] place-items-center overflow-hidden rounded-[26px] bg-[#F4F3EF]">
              <span className="inline-flex items-center gap-[0.32em] text-[clamp(40px,6vw,84px)] font-medium tracking-[-0.045em]">
                <BrandMark tile className="size-[1.1em]" />
                MotionLens
              </span>
            </div>
            <div className="relative grid min-h-[300px] place-items-center rounded-[26px] bg-[#F4F3EF]">
              <div className="flex items-end gap-8">
                {[72, 40, 24, 16].map((s) => (
                  <BrandMark key={s} tile style={{ width: s, height: s }} />
                ))}
              </div>
              <small className="absolute bottom-5 left-6 text-[14px] text-[#5d646a]">Holds its shape down to 16 pixels</small>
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
                  <BrandMark className="size-[40px]" />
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
          <h2 className={h2}>It bounces while it works</h2>
          <p className={say}>
            While something is measured, the ball drops, draws the m as it bounces, and lands as the full stop with a
            small squash. The keyframes come from the same gravity as the mark. It is the loading state everywhere in
            the product. It never spins.
          </p>
          <div className="mt-11 grid gap-3.5 sm:grid-cols-2">
            <div className="grid min-h-[300px] place-items-center rounded-[26px] bg-[#0B0B0C] text-white">
              <BrandMark playing className="size-[180px]" />
            </div>
            <div className="grid min-h-[300px] place-items-center rounded-[26px] bg-[#2A48F0] text-white">
              <BrandMark playing className="size-[180px]" />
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
