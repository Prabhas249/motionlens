import assert from "node:assert/strict";
import { test } from "node:test";
import { FRAME_X, framePaths, markSvg } from "../lib/brand";

test("the mark's frames slow down: gaps 20, 12, 4", () => {
  assert.deepEqual(FRAME_X.slice(1).map((x, i) => x - FRAME_X[i]), [20, 12, 4]);
});

test("one closed path per frame, and the SVG files are valid", () => {
  const paths = framePaths();
  assert.equal(paths.length, 4);
  for (const d of paths) assert.match(d, /^M[\d. -]+[Aa].*Z$/);
  assert.match(markSvg({ square: true, bg: "#000" }), /^<svg [^>]*viewBox="0 0 64 64"><rect /);
});
