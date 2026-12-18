// The MotionLens mark: motion, caught in a lens.
//
// Left to right it is one moving point. The long dash is the point moving
// fast (a fast thing smears), the short dash is it slowing down, and the dot
// is where it comes to rest, inside the lens. That's the product: motion goes
// in, and a measured moment comes out.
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

const H = 8; // dash thickness
const LENS = { cx: 46, cy: 14, outer: 14, inner: 8.5, dot: 5 };
/** The trail, fastest first: each dash is shorter because the point is slower. */
export const TRAIL = [
  { x: 0, w: 15 },
  { x: 19, w: 9 },
] as const;

const pill = (x: number, w: number) => {
  const r = H / 2;
  const y = LENS.cy - r;
  return `M${n(x + r)} ${y}h${n(w - H)}a${r} ${r} 0 0 1 0 ${H}h${n(-(w - H))}a${r} ${r} 0 0 1 0 ${-H}Z`;
};
// Outer edge anticlockwise, inner edge clockwise, so the ring has a hole under either fill rule.
const disc = (r: number, sweep: 0 | 1) =>
  `M${n(LENS.cx - r)} ${LENS.cy}a${r} ${r} 0 1 ${sweep} ${n(r * 2)} 0a${r} ${r} 0 1 ${sweep} ${n(-r * 2)} 0Z`;

/** The mark in parts, in a `0 0 60 28` box: the trail dashes, the lens ring and the dot. */
export function markParts(): { trail: string[]; lens: string; dot: string } {
  return {
    trail: TRAIL.map((t) => pill(t.x, t.w)),
    lens: disc(LENS.outer, 0) + disc(LENS.inner, 1),
    dot: disc(LENS.dot, 0),
  };
}

/** The whole mark as one path. */
export function markPath(): string {
  const p = markParts();
  return p.trail.join("") + p.lens + p.dot;
}

export const MARK_BOX = { w: LENS.cx + LENS.outer, h: LENS.cy * 2 }; // 60 × 28

/** The mark as an SVG document. `square` centres it in a 64×64 tile with an optional background. */
export function markSvg({ color = BRAND.ink, bg, square = false, radius = 14 }: { color?: string; bg?: string; square?: boolean; radius?: number } = {}): string {
  if (!square) {
    const d = markPath();
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MARK_BOX.w} ${MARK_BOX.h}"><path fill="${color}" d="${d}"/></svg>`;
  }
  const size = 64;
  const scale = 46 / MARK_BOX.w;
  const tx = (size - MARK_BOX.w * scale) / 2;
  const ty = (size - MARK_BOX.h * scale) / 2;
  const back = bg ? `<rect width="64" height="64" rx="${radius}" fill="${bg}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${back}<path transform="translate(${n(tx)} ${n(ty)}) scale(${n(scale)})" fill="${color}" d="${markPath()}"/></svg>`;
}
