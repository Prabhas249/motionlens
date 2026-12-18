// The MotionLens mark: an easing curve between its two handles, the way a
// motion designer's graph editor draws it.
//
// It is not a drawn swoosh. The curve is cubic-bezier(0.23, 1, 0.32, 1), the
// easing MotionLens read from linear.app's app screenshot (850ms, 1600ms) on
// 18 Dec 2026. The dots are where the motion starts and where it comes to rest.
//
// Everything is computed here so the SVG files, the React mark, the favicon
// and the social images can never drift apart.

export const BRAND = {
  blue: "#2A48F0",
  ink: "#0B0B0C",
  paper: "#F4F3EF",
  white: "#FFFFFF",
} as const;

const n = (v: number) => +v.toFixed(3);

/** The measured easing the mark is drawn from. */
export const CURVE = [0.23, 1, 0.32, 1] as const;
export const CURVE_SOURCE = { site: "linear.app", element: "app screenshot", start: 850, duration: 1600 };

const BOX = 64;
const PAD = 11; // where the curve starts and ends, from the edges
const SPAN = BOX - PAD * 2;
export const STROKE = 7.5;
const DOT = 5.75;

const at = (x: number, y: number) => `${n(PAD + x * SPAN)} ${n(BOX - PAD - y * SPAN)}`;
const disc = (cx: number, cy: number, r: number) => `M${n(cx - r)} ${n(cy)}a${r} ${r} 0 1 0 ${n(r * 2)} 0a${r} ${r} 0 1 0 ${n(-r * 2)} 0Z`;

/** The mark in parts, in a `0 0 64 64` box: the curve (a stroke) and the two end dots (fills). */
export function markParts(): { curve: string; start: string; end: string } {
  const [x1, y1, x2, y2] = CURVE;
  return {
    curve: `M${at(0, 0)}C${at(x1, y1)} ${at(x2, y2)} ${at(1, 1)}`,
    start: disc(PAD, BOX - PAD, DOT),
    end: disc(BOX - PAD, PAD, DOT),
  };
}

/** SVG markup for the mark in one colour (no outer <svg>). */
export function markInner(color: string): string {
  const p = markParts();
  return `<path d="${p.curve}" fill="none" stroke="${color}" stroke-width="${STROKE}" stroke-linecap="round"/><path d="${p.start}${p.end}" fill="${color}"/>`;
}

export const MARK_BOX = { w: BOX, h: BOX };

/** The mark as an SVG document. `square` puts it on a 64×64 tile with an optional background. */
export function markSvg({ color = BRAND.ink, bg, square = false, radius = 15 }: { color?: string; bg?: string; square?: boolean; radius?: number } = {}): string {
  if (!square) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${markInner(color)}</svg>`;
  const back = bg ? `<rect width="64" height="64" rx="${radius}" fill="${bg}"/>` : "";
  // On a tile the mark sits at 64% so the corners keep their air.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${back}<g transform="translate(11.52 11.52) scale(0.64)">${markInner(color)}</g></svg>`;
}
