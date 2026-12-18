// The MotionLens mark: four frames of one dot easing to a stop.
//
// Frames are an equal time apart; each one sits where an ease-out curve puts
// it, so the gaps shrink (20, 12, 4) as the dot slows down. That shrinking gap
// is the thing MotionLens measures. Every frame but the last is cut by the
// frame in front of it, the way an onion skin of a moving object looks.
//
// Everything is computed here so the SVG files, the React mark, the favicon
// and the social images can never drift apart.

export const BRAND = {
  blue: "#2A48F0",
  ink: "#0B0B0C",
  paper: "#F4F3EF",
  white: "#FFFFFF",
} as const;

const R = 10; // frame radius
const GAP = 2.4; // white space between a frame and the one in front of it
const SPAN = 36; // distance the dot travels
const FRAMES = 4;
const easeOut = (t: number) => 1 - (1 - t) ** 2;

/** Where each frame sits along the path, from the curve. */
export const FRAME_X = Array.from({ length: FRAMES }, (_, i) => +(SPAN * easeOut(i / (FRAMES - 1))).toFixed(3));

const n = (v: number) => +v.toFixed(3);

/** Circle `a` minus a slightly larger circle centred `d` to its right. */
function crescent(cx: number, cy: number, d: number): string {
  const big = R + GAP;
  const x = (d * d + R * R - big * big) / (2 * d); // where the two circles cross, from cx
  const y = Math.sqrt(R * R - x * x);
  const top = `${n(cx + x)} ${n(cy - y)}`;
  const bottom = `${n(cx + x)} ${n(cy + y)}`;
  // Round the back of the frame (the larger arc when the cut is right of centre), then back along the cut.
  return `M${top}A${R} ${R} 0 ${x > 0 ? 1 : 0} 0 ${bottom}A${big} ${big} 0 0 1 ${top}Z`;
}

const circle = (cx: number, cy: number) => `M${n(cx - R)} ${cy}a${R} ${R} 0 1 0 ${R * 2} 0a${R} ${R} 0 1 0 ${-R * 2} 0Z`;

/** One path per frame, oldest first, in a `0 0 56 20` box. */
export function framePaths(ox = R, oy = R): string[] {
  return FRAME_X.map((x, i) =>
    i === FRAME_X.length - 1 ? circle(ox + x, oy) : crescent(ox + x, oy, FRAME_X[i + 1] - x),
  );
}

export const MARK_BOX = { w: SPAN + R * 2, h: R * 2 }; // 56 × 20

/** The mark as an SVG document. `square` centres it in a 64×64 tile with an optional background. */
export function markSvg({ color = BRAND.ink, bg, square = false, radius = 14 }: { color?: string; bg?: string; square?: boolean; radius?: number } = {}): string {
  if (!square) {
    const d = framePaths().join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MARK_BOX.w} ${MARK_BOX.h}"><path fill="${color}" d="${d}"/></svg>`;
  }
  const size = 64;
  const scale = 44 / MARK_BOX.w;
  const tx = (size - MARK_BOX.w * scale) / 2;
  const ty = (size - MARK_BOX.h * scale) / 2;
  const back = bg ? `<rect width="64" height="64" rx="${radius}" fill="${bg}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${back}<path transform="translate(${n(tx)} ${n(ty)}) scale(${n(scale)})" fill="${color}" d="${framePaths().join("")}"/></svg>`;
}
