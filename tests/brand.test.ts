import assert from "node:assert/strict";
import { test } from "node:test";
import { BALL, BOUNCE, STROKE, ballAt, bounceKeyframes, markParts, markSvg } from "../lib/brand";

const pts = () => [...markParts().trail.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]);

test("the m is a bounce: three feet on the ground, the second arch lower than the first", () => {
  const p = pts();
  assert.deepEqual(p[0], [BOUNCE.x0, BOUNCE.ground - BOUNCE.drop]); // dropped from rest at the top of the stem
  // a foot is a lowest point of the path (largest y), touching the ground
  const feet = p.filter(([, y], i) => y > BOUNCE.ground - 0.5 && y >= (p[i - 1]?.[1] ?? -1) && y >= (p[i + 1]?.[1] ?? -1));
  assert.equal(feet.length, 3);
  const mid = feet[1][0];
  const top = (from: number, to: number) => Math.min(...p.filter(([x]) => x > from && x < to).map(([, y]) => y));
  const arch1 = BOUNCE.ground - top(feet[0][0], mid), arch2 = BOUNCE.ground - top(mid, feet[2][0]);
  assert.ok(Math.abs(arch2 / arch1 - BOUNCE.keep ** 2) < 0.02, `arch ratio ${arch2 / arch1}`);
});

test("the full stop rests on the same baseline as the feet, and the ball lands there", () => {
  assert.equal(+(BALL.cy + BALL.r).toFixed(3), BOUNCE.ground + STROKE / 2);
  assert.deepEqual(ballAt(Infinity), [BOUNCE.x1, BOUNCE.ground]);
});

test("everything fits in the 64 box", () => {
  for (const [x, y] of pts()) assert.ok(x - STROKE / 2 >= 0 && x + STROKE / 2 <= 64 && y - STROKE / 2 >= 0 && y + STROKE / 2 <= 64);
  assert.ok(BALL.cx + BALL.r <= 64);
});

test("the loading keyframes start at the drop and end drawn", () => {
  const k = bounceKeyframes();
  assert.match(k.trail, /^0%\{stroke-dashoffset:1;/);
  assert.match(k.trail, /100%\{stroke-dashoffset:0;opacity:0\}$/);
  assert.match(k.ball, /^0%\{transform:translate\(/);
});

test("the SVG files are valid", () => {
  assert.match(markSvg(), /^<svg [^>]*viewBox="0 0 64 64"><path /);
  assert.match(markSvg({ square: true, bg: "#000" }), /^<svg [^>]*viewBox="0 0 64 64"><rect /);
});
