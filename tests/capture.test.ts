import assert from "node:assert/strict";
import { test } from "node:test";
import { fitTrack, summarize, type RawCapture } from "../lib/engine/capture";
import { bezierAt } from "../lib/engine/easing";

const sampled = (from: number, to: number, start: number, dur: number, curve: number[]): [number, number][] =>
  Array.from({ length: Math.round(dur / 16.7) + 1 }, (_, i) => {
    const x = Math.min(1, (i * 16.7) / dur);
    return [start + x * dur, from + (to - from) * bezierAt(curve, x)];
  });

test("fitTrack names the curve a sampled motion follows", () => {
  const [m] = fitTrack(sampled(40, 0, 500, 600, [0.16, 1, 0.3, 1]));
  assert.equal(m.easing, "≈ cubic-bezier(0.16, 1, 0.3, 1)");
  assert.equal(Math.round(m.duration), 600);
  assert.equal(m.start, 500);
});

test("fitTrack splits separate moves and ignores stillness", () => {
  const moves = fitTrack([...sampled(0, 100, 0, 300, [0, 0, 1, 1]), ...sampled(100, 0, 900, 300, [0, 0, 1, 1])]);
  assert.deepEqual(moves.map((m) => [Math.round(m.from), Math.round(m.to)]), [[0, 100], [100, 0]]);
  assert.equal(fitTrack([[0, 5], [16, 5], [32, 5], [48, 5], [64, 5], [80, 5]]).length, 0);
});

test("summarize moves times onto the clip's clock and folds siblings into a stagger", () => {
  const anim = (i: number) => ({
    el: `div.card "${i}"`, group: "div.card", source: "css-animation" as const, start: 1000 + i * 80, duration: 500,
    easing: "linear", iterations: 1, props: [{ name: "opacity", from: "0", to: "1", easing: "ease-out" }],
  });
  const raw: RawCapture = { origin: 10_000, animations: [0, 1, 2].map(anim), tracks: [] };
  const rows = summarize(raw, 10_400, 5000);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].start_ms, rows[0].count, rows[0].stagger_ms, rows[0].easing], [600, 3, 80, "ease-out"]);
});

test("a stagger is the delays the page set, not a frame the browser lost", () => {
  const anim = (start: number, delay: number) => ({
    el: "p", group: "p", source: "css-animation" as const, start, delay, duration: 640,
    easing: "ease", iterations: 1, props: [{ name: "opacity", from: "0", to: "1", easing: "ease" }],
  });
  // The second paragraph began 17ms late (a busy main thread); its delay is still 90ms after the first.
  const [row] = summarize({ origin: 0, animations: [anim(50, 0), anim(157, 90)], tracks: [] }, 0, 3000);
  assert.deepEqual([row.count, row.stagger_ms, row.start_ms], [2, 90, 50]);
  // Siblings started far apart (each when it scrolled in) keep the measured gap.
  const [apart] = summarize({ origin: 0, animations: [anim(50, 0), anim(650, 0)], tracks: [] }, 0, 3000);
  assert.equal(apart.stagger_ms, 600);
});

const css = (el: string, start: number, name: string, from: string, to: string, group = el.split(" ")[0]) => ({
  el, group, source: "css-transition" as const, start, duration: 400, easing: "ease", iterations: 1,
  props: [{ name, from, to, easing: "ease" }],
});

test("four sides changing alike fold into the shorthand", () => {
  const sides = ["borderTopColor", "borderRightColor", "borderBottomColor", "borderLeftColor"];
  const raw: RawCapture = { origin: 0, animations: sides.map((s) => css("a.btn", 100, s, "red", "blue")), tracks: [] };
  const rows = summarize(raw, 0, 3000);
  assert.deepEqual(rows.map((r) => r.property), ["borderColor"]);
  // Three sides alone stay as they are.
  const three: RawCapture = { origin: 0, animations: sides.slice(0, 3).map((s) => css("a.btn", 100, s, "red", "blue")), tracks: [] };
  assert.equal(summarize(three, 0, 3000).length, 3);
});

test("numbered siblings fold together, different tags do not", () => {
  const raw: RawCapture = {
    origin: 0,
    animations: [
      css("a#item-8.dot", 100, "opacity", "1", "0"), css("a#item-9.dot", 100, "opacity", "1", "0"),
      css("h1.t", 100, "opacity", "0", "1"), css("h2.t", 100, "opacity", "0", "1"),
    ],
    tracks: [],
  };
  const rows = summarize(raw, 0, 3000);
  assert.deepEqual(rows.map((r) => [r.element, r.count ?? 1]), [["a#item-8.dot", 2], ["h1.t", 1], ["h2.t", 1]]);
});

test("siblings landing on scattered numbers become one row with a range", () => {
  const ends = ["0.21", "0.13", "0.34", "0.26"];
  const raw: RawCapture = { origin: 0, animations: ends.map((e, i) => css("img.dot", 100 + i * 45, "opacity", "0", e)), tracks: [] };
  const [row, ...rest] = summarize(raw, 0, 3000);
  assert.equal(rest.length, 0);
  assert.deepEqual([row.to, row.count, row.stagger_ms], ["0.13–0.34", 4, 45]);
  // Two different ends are two states, not a scatter; colours never become a range.
  const two: RawCapture = { origin: 0, animations: [css("p", 100, "opacity", "0", "1"), css("p", 100, "opacity", "0", "0.5")], tracks: [] };
  assert.equal(summarize(two, 0, 3000).length, 2);
  const colours: RawCapture = { origin: 0, animations: ["red", "blue", "green"].map((c) => css("p", 100, "color", "black", c)), tracks: [] };
  assert.equal(summarize(colours, 0, 3000).length, 3);
});

