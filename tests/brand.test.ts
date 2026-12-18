import assert from "node:assert/strict";
import { test } from "node:test";
import { MARK_BOX, TRAIL, markParts, markPath, markSvg } from "../lib/brand";

test("the trail slows down: each dash is shorter than the one before", () => {
  for (let i = 1; i < TRAIL.length; i++) assert.ok(TRAIL[i].w < TRAIL[i - 1].w);
  assert.ok(TRAIL.every((t) => t.x + t.w <= MARK_BOX.w - 28), "the trail ends before the lens");
});

test("closed paths, and the SVG files are valid", () => {
  const p = markParts();
  for (const d of [...p.trail, p.lens, p.dot]) assert.match(d, /^M[\d. -]+.*Z$/);
  assert.equal(markPath(), p.trail.join("") + p.lens + p.dot);
  assert.deepEqual(MARK_BOX, { w: 60, h: 28 });
  assert.match(markSvg({ square: true, bg: "#000" }), /^<svg [^>]*viewBox="0 0 64 64"><rect /);
});
