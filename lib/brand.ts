// The MotionLens mark: a bouncing ball whose path is a lowercase m.
//
// Nothing is drawn by hand. A ball is dropped from rest (the stem), bounces twice
// (the two arches; its three touches are the m's feet), keeping 90% of its speed
// on every bounce, then hops once more and rests as the full stop. The bouncing
// ball is the first exercise every animator does: it teaches timing and spacing,
// the two things MotionLens measures.
//
// Everything is computed here so the SVG files, the React mark, the favicon,
// the social images and the loading animation can never drift apart.

export const BRAND = {
  blue: "#2A48F0",
  ink: "#0B0B0C",
  paper: "#F4F3EF",
  white: "#FFFFFF",
} as const;

const n = (v: number) => +v.toFixed(3);

/** The physics: where the ball starts and rests, the ground, the drop height, and how much speed each bounce keeps. */
export const BOUNCE = { x0: 8, x1: 55.4, ground: 44, drop: 23, keep: 0.9 } as const;
export const STROKE = 7.6;
const R = 4.7;

// g = 1. A drop from rest takes sqrt(2h); a full bounce takes 2·sqrt(2h).
const heights = [0, 1, 2, 3].map((i) => BOUNCE.drop * BOUNCE.keep ** (2 * i));
const times = heights.map((h, i) => (i ? 2 : 1) * Math.sqrt(2 * h));
const TOTAL = times.reduce((a, b) => a + b, 0);
const VX = (BOUNCE.x1 - BOUNCE.x0) / TOTAL;
/** The m ends where the second bounce lands; the last hop is the ball alone. */
const TRAIL_END = times[0] + times[1] + times[2];

/** Where the ball is at physics time t (0…TOTAL), in the 64-unit box. */
export function ballAt(t: number): [number, number] {
  t = Math.max(0, Math.min(TOTAL, t));
  let acc = 0;
  for (let i = 0; i < times.length; i++) {
    if (t <= acc + times[i] + 1e-9 || i === times.length - 1) {
      const lt = Math.min(t - acc, times[i]);
      const h = heights[i];
      const y = i === 0 ? h - (lt * lt) / 2 : Math.sqrt(2 * h) * lt - (lt * lt) / 2;
      return [BOUNCE.x0 + VX * t, BOUNCE.ground - y];
    }
    acc += times[i];
  }
  return [BOUNCE.x1, BOUNCE.ground];
}

const disc = (cx: number, cy: number, r: number) => `M${n(cx - r)} ${n(cy)}a${r} ${r} 0 1 0 ${n(r * 2)} 0a${r} ${r} 0 1 0 ${n(-r * 2)} 0Z`;
/** The full stop sits on the same baseline as the bottoms of the m's feet. */
export const BALL = { cx: BOUNCE.x1, cy: n(BOUNCE.ground + STROKE / 2 - R), r: R } as const;

const SAMPLES = 240;
const trailPts = Array.from({ length: SAMPLES + 1 }, (_, i) => ballAt((TRAIL_END * i) / SAMPLES));

/** The mark in parts, in a `0 0 64 64` box: the m (a stroke) and the ball (a fill). */
export function markParts(): { trail: string; ball: string } {
  const trail = trailPts.map(([x, y], i) => `${i ? "L" : "M"}${n(x)} ${n(y)}`).join("");
  return { trail, ball: disc(BALL.cx, BALL.cy, BALL.r) };
}

/** SVG markup for the mark in one colour (no outer <svg>). */
export function markInner(color: string): string {
  const p = markParts();
  return `<path d="${p.trail}" fill="none" stroke="${color}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round"/><path d="${p.ball}" fill="${color}"/>`;
}

/**
 * Keyframes for the loading state, sampled from the same physics: the ball drops,
 * draws the m as it bounces, lands as the full stop with a small squash, holds, fades.
 * `motion` is the share of the loop spent moving. Use with a `linear` timing function:
 * the gravity is already in the keyframes.
 */
export function bounceKeyframes(motion = 0.6): { ball: string; trail: string } {
  const cum = [0];
  for (let i = 1; i <= SAMPLES; i++) cum.push(cum[i - 1] + Math.hypot(trailPts[i][0] - trailPts[i - 1][0], trailPts[i][1] - trailPts[i - 1][1]));
  const steps = 48;
  let ball = "";
  let trail = "";
  for (let i = 0; i <= steps; i++) {
    const t = (TOTAL * i) / steps;
    const [x, y] = ballAt(t);
    const at = `${n((i / steps) * motion * 100)}%`;
    const settle = (BOUNCE.ground - BALL.cy) * (t / TOTAL); // the ball's centre ends on the baseline
    ball += `${at}{transform:translate(${n(x - BALL.cx)}px,${n(y - settle - BALL.cy)}px);opacity:1}`;
    const k = Math.round(Math.min(1, t / TRAIL_END) * SAMPLES);
    trail += `${at}{stroke-dashoffset:${n(1 - cum[k] / cum[SAMPLES])};opacity:1}`;
  }
  const m = motion * 100;
  ball += `${n(m + 4)}%{transform:scale(1.18,.84)}${n(m + 9)}%{transform:scale(.96,1.04)}${n(m + 13)}%,88%{transform:none;opacity:1}100%{transform:none;opacity:0}`;
  trail += `88%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}`;
  return { ball, trail };
}

/** How the mark sits on a 64×64 tile (app icon, favicon): it is wider than tall, so it can fill 74% and keep the corners clear. */
export const TILE = "translate(8.2 7.95) scale(0.74)";

export const MARK_BOX = { w: 64, h: 64 };

/** The mark as an SVG document. `square` puts it on a 64×64 tile with an optional background. */
export function markSvg({ color = BRAND.ink, bg, square = false, radius = 15 }: { color?: string; bg?: string; square?: boolean; radius?: number } = {}): string {
  if (!square) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${markInner(color)}</svg>`;
  const back = bg ? `<rect width="64" height="64" rx="${radius}" fill="${bg}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${back}<g transform="${TILE}">${markInner(color)}</g></svg>`;
}
