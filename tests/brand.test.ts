import assert from "node:assert/strict";
import { test } from "node:test";
import { CURVE, markParts, markSvg } from "../lib/brand";

test("the mark is the measured easing, ending where it starts its rest", () => {
  assert.deepEqual([...CURVE], [0.23, 1, 0.32, 1]);
  const { curve } = markParts();
  assert.match(curve, /^M11 53C/);
  assert.match(curve, / 53 11$/);
});

test("the SVG files are valid", () => {
  assert.match(markSvg(), /^<svg [^>]*viewBox="0 0 64 64"><path /);
  assert.match(markSvg({ square: true, bg: "#000" }), /^<svg [^>]*viewBox="0 0 64 64"><rect /);
});
