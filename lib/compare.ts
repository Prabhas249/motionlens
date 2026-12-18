// Compares the motion measured on two pages (a reference and your copy) and says what differs.
import { NAMED } from "./engine/capture";
import { bezierAt } from "./engine/easing";
import type { MeasuredMotion } from "./engine/types";
import { ms } from "./blueprint-export";

/** The curve named in a label, without the recorder's "≈" or "custom, nearest" prefix. */
const approximate = (easing: string) => easing.replace(/^(≈|custom, nearest)\s*/, "").trim();
const isFit = (easing: string) => /^(≈|custom|spring)/.test(easing);

/** A CSS easing as a cubic bezier, or null for steps() and spring labels. */
export function bezierOf(easing: string): number[] | null {
  const name = approximate(easing);
  const named = NAMED.find(([n]) => n === name)?.[1];
  if (named) return named;
  const m = /^cubic-bezier\(([^)]+)\)$/.exec(name);
  const v = m?.[1].split(",").map(Number);
  return v?.length === 4 && v.every(Number.isFinite) ? v : null;
}

/** Largest gap between two easing curves, 0 = the same curve. */
function curveGap(a: string, b: string): number {
  if (approximate(a) === approximate(b)) return 0;
  const [x, y] = [bezierOf(a), bezierOf(b)];
  if (!x || !y) return 1;
  let gap = 0;
  for (let i = 1; i < 20; i++) gap = Math.max(gap, Math.abs(bezierAt(x, i / 20) - bezierAt(y, i / 20)));
  return gap;
}

export type Difference = { element: string; property: string; what: string; reference: string; yours: string; sampled: boolean };
export type Comparison = {
  /** How much later your page's motion runs overall. Page loads start at slightly different moments, so this is removed before comparing. */
  offset_ms: number;
  matched: number;
  total: number;
  differences: Difference[];
  missing: MeasuredMotion[];
  extra: MeasuredMotion[];
};

const loops = (m: MeasuredMotion) => m.iterations === "infinite";
/** Values a script set are sampled once per frame, so their endpoints and grouping are approximate. */
const sampled = (m: MeasuredMotion) => m.source === "js-style";
const numbers = (v: string) => (v.match(/-?\d*\.?\d+/g) ?? []).map(Number);
function sameValues(r: MeasuredMotion, y: MeasuredMotion): boolean {
  if (norm(r.from) === norm(y.from) && norm(r.to) === norm(y.to)) return true;
  if (!sampled(r) && !sampled(y)) return false;
  const [a, b] = [[...numbers(r.from), ...numbers(r.to)], [...numbers(y.from), ...numbers(y.to)]];
  const travel = Math.max(1, ...a.map((v, i) => Math.abs(v - (a[(i + a.length / 2) % a.length] ?? v))));
  return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= travel * 0.1);
}
const norm = (v: string) => v.replace(/\s+/g, "").replace(/(\D)0\./g, "$1.").toLowerCase();

/**
 * Pairs motions by property and order of appearance, since the two pages rarely share selectors.
 * A pair is a match when start, duration, easing, stagger and values all agree within what the eye can see.
 */
export function compareMotion(reference: MeasuredMotion[], yours: MeasuredMotion[]): Comparison {
  const byStart = (list: MeasuredMotion[]) => [...list].sort((a, b) => a.start_ms - b.start_ms);
  const ref = byStart(reference);
  const left = byStart(yours);
  const rank = (list: MeasuredMotion[], m: MeasuredMotion) =>
    list.filter((o) => o.property === m.property && loops(o) === loops(m)).indexOf(m);

  const pairs: [MeasuredMotion, MeasuredMotion][] = [];
  const kind = (m: MeasuredMotion) => `${m.property}|${loops(m)}`;
  const take = (r: MeasuredMotion, y: MeasuredMotion) => {
    left.splice(left.indexOf(y), 1);
    pairs.push([r, y]);
  };
  // The same element and property on both pages (a page against itself, or copied markup) pairs first.
  const unpaired: MeasuredMotion[] = [];
  for (const r of ref) {
    const same = left.filter((y) => kind(y) === kind(r) && y.element === r.element);
    if (same.length) take(r, same.reduce((a, b) => (Math.abs(b.start_ms - r.start_ms) < Math.abs(a.start_ms - r.start_ms) ? b : a)));
    else unpaired.push(r);
  }
  // The rest by order of appearance among motions of the same property.
  const missing: MeasuredMotion[] = [];
  for (const r of unpaired) {
    const options = left.filter((y) => kind(y) === kind(r));
    if (!options.length) {
      missing.push(r);
      continue;
    }
    const cost = (y: MeasuredMotion) => Math.abs(rank(yours, y) - rank(reference, r)) + Math.abs(y.start_ms - r.start_ms) / 2000;
    take(r, options.reduce((a, b) => (cost(b) < cost(a) ? b : a)));
  }
  pairs.sort((a, b) => a[0].start_ms - b[0].start_ms);

  const shifts = pairs.filter(([r]) => !loops(r)).map(([r, y]) => y.start_ms - r.start_ms).sort((a, b) => a - b);
  const offset = shifts.length ? shifts[Math.floor((shifts.length - 1) / 2)] : 0;

  const differences: Difference[] = [];
  let matched = 0;
  for (const [r, y] of pairs) {
    const found: Omit<Difference, "element" | "property" | "sampled">[] = [];
    const add = (what: string, a: string, b: string) => found.push({ what, reference: a, yours: b });
    if (!loops(r) && Math.abs(r.start_ms + offset - y.start_ms) > 30) add("start", ms(r.start_ms), ms(y.start_ms - offset));
    if (Math.abs(r.duration_ms - y.duration_ms) > Math.max(30, r.duration_ms * 0.08)) add("duration", ms(r.duration_ms), ms(y.duration_ms));
    // A fitted (≈) curve can't separate close neighbours such as expo-out and quint-out.
    const fitted = isFit(r.easing) || isFit(y.easing);
    if (curveGap(r.easing, y.easing) > (fitted ? 0.1 : 0.05)) add("easing", r.easing, y.easing);
    if (sampled(r) || sampled(y)) {
      // grouping of sampled rows is unreliable, so element counts and staggers aren't compared
    } else if ((r.count ?? 1) !== (y.count ?? 1)) add("elements", String(r.count ?? 1), String(y.count ?? 1));
    else if (r.count && Math.abs((r.stagger_ms ?? 0) - (y.stagger_ms ?? 0)) > 10) add("stagger", ms(r.stagger_ms ?? 0), ms(y.stagger_ms ?? 0));
    if (r.iterations !== y.iterations) add("repeats", String(r.iterations), String(y.iterations));
    if (!sameValues(r, y)) add("values", `${r.from} → ${r.to}`, `${y.from} → ${y.to}`);
    if (!found.length) matched++;
    differences.push(...found.map((d) => ({ element: r.element === y.element ? r.element : `${r.element} ↔ ${y.element}`, property: r.property, sampled: sampled(r) || sampled(y), ...d })));
  }
  return { offset_ms: offset, matched, total: ref.length, differences, missing, extra: left };
}

const cell = (s: string, max = 60) => {
  const flat = s.replace(/\|/g, "\\|").replace(/\s+/g, " ");
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};
const MAX_ROWS = 30;

export function comparisonMarkdown(c: Comparison): string {
  const out = [`**${c.matched} of ${c.total}** motions on the reference match yours.`];
  if (Math.abs(c.offset_ms) > 30) {
    out.push(`Your page's motion runs ${ms(Math.abs(c.offset_ms))} ${c.offset_ms > 0 ? "later" : "earlier"} overall; start times below have that removed.`);
  }
  if (c.differences.length) {
    out.push(
      "",
      "| Element | Property | What | Reference | Yours |",
      "| --- | --- | --- | --- | --- |",
      ...c.differences.slice(0, MAX_ROWS).map((d) => `| ${cell(d.element)} | ${d.property} | ${d.what} | ${cell(d.reference)} | ${cell(d.yours)} |`),
    );
    if (c.differences.length > MAX_ROWS) out.push(`\n…and ${c.differences.length - MAX_ROWS} more differences.`);
    const sampledRows = c.differences.filter((d) => d.sampled).length;
    if (sampledRows) {
      out.push(
        `\n${sampledRows} of these involve motion set by a script (e.g. GSAP), which is sampled frame by frame and can vary between loads. Compare again before acting on a small gap there; CSS and Web Animations values are exact.`,
      );
    }
  }
  const list = (title: string, rows: MeasuredMotion[]) =>
    rows.length
      ? ["", title, ...rows.slice(0, MAX_ROWS).map((m) => `- ${cell(m.element)}: ${m.property} ${cell(m.from)} → ${cell(m.to)}, ${ms(m.duration_ms)} at ${ms(m.start_ms)}, ${m.easing}`)]
      : [];
  out.push(...list("**On the reference, missing from yours:**", c.missing), ...list("**Only on yours:**", c.extra));
  return out.join("\n");
}
