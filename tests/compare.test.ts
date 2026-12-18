import assert from "node:assert/strict";
import { test } from "node:test";
import { bezierOf, compareMotion, comparisonMarkdown } from "../lib/compare";
import type { MeasuredMotion } from "../lib/engine/types";

const row = (over: Partial<MeasuredMotion>): MeasuredMotion => ({
  element: "h1", source: "css-animation", property: "opacity", from: "0", to: "1",
  start_ms: 300, duration_ms: 700, easing: "cubic-bezier(0.16, 1, 0.3, 1)", iterations: 1, ...over,
});

test("reads easings in every form the recorder writes", () => {
  assert.deepEqual(bezierOf("ease-out"), [0, 0, 0.58, 1]);
  assert.deepEqual(bezierOf("≈ cubic-bezier(0.22, 1, 0.36, 1)"), [0.22, 1, 0.36, 1]);
  assert.equal(bezierOf("steps(4)"), null);
});

test("an exact copy matches, even with other selectors", () => {
  const ref = [row({}), row({ element: "div.card", property: "transform", from: "translateY(40px)", to: "none", start_ms: 900, count: 3, stagger_ms: 120 })];
  const mine = [row({ element: "h2.title" }), row({ element: "li", property: "transform", from: "translateY(40px)", to: "none", start_ms: 905, count: 3, stagger_ms: 120 })];
  const c = compareMotion(ref, mine);
  assert.deepEqual([c.matched, c.total, c.differences.length], [2, 2, 0]);
});

test("names each difference and what is missing or extra", () => {
  const ref = [row({}), row({ property: "transform", from: "scale(0.9)", to: "none", start_ms: 500 }), row({ property: "filter", from: "blur(8px)", to: "none" })];
  const mine = [
    row({ duration_ms: 400, easing: "ease" }),
    row({ property: "transform", from: "scale(0.8)", to: "none", start_ms: 500 }),
    row({ property: "color", from: "red", to: "blue" }),
  ];
  const c = compareMotion(ref, mine);
  assert.equal(c.matched, 0);
  assert.deepEqual(c.differences.map((d) => d.what), ["duration", "easing", "values"]);
  assert.deepEqual([c.missing.map((m) => m.property), c.extra.map((m) => m.property)], [["filter"], ["color"]]);
  const md = comparisonMarkdown(c);
  assert.match(md, /\*\*0 of 3\*\*/);
  assert.match(md, /\| opacity \| duration \| 700ms \| 400ms \|/);
  assert.match(md, /missing from yours:\*\*\n- h1: filter blur\(8px\) → none/);
});

test("small differences the eye can't see still match", () => {
  const c = compareMotion([row({})], [row({ start_ms: 320, duration_ms: 730, easing: "≈ cubic-bezier(0.22, 1, 0.36, 1)" })]);
  assert.equal(c.matched, 1);
});

test("a page loading later overall is not a difference", () => {
  const ref = [row({}), row({ property: "transform", from: "translateY(8px)", to: "none", start_ms: 900 })];
  const mine = ref.map((m) => ({ ...m, start_ms: m.start_ms + 90 }));
  const c = compareMotion(ref, mine);
  assert.deepEqual([c.offset_ms, c.matched], [90, 2]);
  assert.match(comparisonMarkdown(c), /runs 90ms later overall/);
  const shifted = compareMotion(ref, [mine[0], { ...mine[1], start_ms: 1300 }]);
  assert.deepEqual(shifted.differences.map((d) => [d.what, d.reference, d.yours]), [["start", "900ms", "1.21s"]]);
});

test("values a script set are compared loosely, because they are sampled mid-flight", () => {
  const ref = [row({ source: "js-style", property: "translateY", from: "186.85px", to: "0px", easing: "custom, nearest cubic-bezier(0.22, 1, 0.36, 1)" })];
  const close = compareMotion(ref, [{ ...ref[0], from: "178.36px", easing: "≈ cubic-bezier(0.22, 1, 0.36, 1)", count: 2 }]);
  assert.equal(close.matched, 1);
  const far = compareMotion(ref, [{ ...ref[0], from: "60px" }]);
  assert.deepEqual(far.differences.map((d) => d.what), ["values"]);
});
