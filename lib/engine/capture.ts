// Reads animations out of a running page instead of estimating them from pixels.
// `installRecorder` runs inside the page before any of its own scripts; `summarize`
// turns what it saw into MeasuredMotion rows on the clip's clock.
import { bezierAt } from "./easing";
import type { MeasuredMotion } from "./types";

type RawAnimation = {
  el: string; group: string;
  source: "css-animation" | "css-transition" | "web-animation";
  start: number; duration: number; easing: string; iterations: number | "infinite";
  /** The delay the page set. `start` includes it; `start - delay` is when the browser began the animation. */
  delay?: number;
  props: { name: string; from: string; to: string; easing: string }[];
};
type RawTrack = {
  el: string; group: string; prop: string; samples: [number, number][]; unit?: string;
  /** The value before the script first wrote it, when the old inline style says. */
  base?: number;
};
export type RawCapture = {
  origin: number;
  animations: RawAnimation[];
  tracks: RawTrack[];
  /** Animations the page set up but never played while we watched: usually waiting to scroll into view. */
  waiting?: number;
};

/** Serialized into the page: must not reference anything outside its own body. */
export function installRecorder() {
  const animations: RawAnimation[] = [];
  const seen = new WeakSet<Animation>();
  const tracks = new Map<Element, Record<string, RawTrack>>();
  const MAX = 400;

  const group = (el: Element) => {
    const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 3).join(".") : "";
    return el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "") + (cls ? `.${cls}` : "");
  };
  const label = (el: Element, pseudo = "") => {
    const text = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40);
    return group(el) + pseudo + (text ? ` "${text}"` : "");
  };

  const readAnimations = () => {
    for (const a of document.getAnimations()) {
      if (seen.has(a) || animations.length >= MAX || a.startTime === null) continue;
      const fx = a.effect as KeyframeEffect | null;
      const el = fx?.target;
      if (!fx || !el) continue;
      seen.add(a);
      const timing = fx.getComputedTiming();
      const frames = fx.getKeyframes();
      if (frames.length < 2 || !Number(timing.duration)) continue;
      const skip = new Set(["offset", "computedOffset", "easing", "composite"]);
      const names = [...new Set(frames.flatMap((f) => Object.keys(f)))].filter((k) => !skip.has(k));
      const props = names.flatMap((name) => {
        const having = frames.filter((f) => f[name] != null);
        const from = String(having[0]?.[name] ?? "");
        const to = String(having[having.length - 1]?.[name] ?? "");
        const mid = having.slice(1, -1).map((f) => String(f[name]));
        if (from === to && mid.every((m) => m === from)) return [];
        return [{ name, from, to: mid.length && mid.length < 4 ? [...mid, to].join(" → ") : to, easing: String(having[0]?.easing ?? "linear") }];
      });
      if (!props.length) continue;
      const kind = a.constructor.name;
      animations.push({
        el: label(el, fx.pseudoElement ?? ""),
        group: group(el) + (fx.pseudoElement ?? ""),
        source: kind === "CSSAnimation" ? "css-animation" : kind === "CSSTransition" ? "css-transition" : "web-animation",
        start: Number(a.startTime) + Number(timing.delay ?? 0),
        delay: Number(timing.delay ?? 0),
        duration: Number(timing.duration),
        easing: String(timing.easing ?? "linear"),
        iterations: timing.iterations === Infinity ? "infinite" : Number(timing.iterations ?? 1),
        props,
      });
    }
  };

  // GSAP, anime.js and Motion's JS path write inline styles every frame.
  const dirty = new Set<HTMLElement>();
  // The inline style an element had before a script first touched it: the move's starting value,
  // which the first sample (already a frame into the move) has passed.
  const before = new Map<HTMLElement, Record<string, number>>();
  const scratch = document.createElement("div");
  const baseOf = (old: string) => {
    scratch.style.cssText = old;
    const out: Record<string, number> = { opacity: scratch.style.opacity ? parseFloat(scratch.style.opacity) : 1 };
    const tf = scratch.style.transform;
    try {
      const m = new DOMMatrix(tf && tf !== "none" ? tf : undefined);
      Object.assign(out, { translateX: m.e, translateY: m.f, scale: Math.hypot(m.a, m.b), rotate: (Math.atan2(m.b, m.a) * 180) / Math.PI });
    } catch { /* relative units: no base */ }
    return out;
  };
  const readStyles = (now: number) => {
    for (const el of dirty) {
      let t = tracks.get(el);
      if (!t) {
        if (tracks.size >= MAX) continue;
        tracks.set(el, (t = {}));
      }
      const put = (prop: string, v: number, unit?: string) => {
        if (!Number.isFinite(v)) return;
        const tr = (t![prop] ??= { el: label(el), group: group(el), prop, samples: [], unit, base: before.get(el)?.[prop] });
        if (tr.samples.length < 2000) tr.samples.push([now, Math.round(v * 1000) / 1000]);
      };
      if (el.style.opacity) put("opacity", parseFloat(el.style.opacity));
      if (el.style.transform && el.style.transform !== "none") {
        try {
          const m = new DOMMatrix(getComputedStyle(el).transform);
          put("translateX", m.e);
          put("translateY", m.f);
          put("scale", Math.hypot(m.a, m.b));
          put("rotate", (Math.atan2(m.b, m.a) * 180) / Math.PI);
        } catch { /* unparsable transform */ }
      }
      // Custom properties a script drives (Framer sites, GSAP, scroll progress): any single number, with its unit.
      for (let i = 0; i < el.style.length; i++) {
        const name = el.style[i];
        if (!name.startsWith("--")) continue;
        const m = el.style.getPropertyValue(name).trim().match(/^(-?\d*\.?\d+)(px|%|deg|rem|em|vw|vh|ms|s)?$/);
        if (m) put(name, parseFloat(m[1]), m[2]);
      }
    }
    dirty.clear();
  };
  new MutationObserver((list) => {
    for (const r of list) {
      if (!(r.target instanceof HTMLElement)) continue;
      if (!before.has(r.target) && !tracks.has(r.target) && before.size < MAX * 4) before.set(r.target, baseOf(r.oldValue ?? ""));
      dirty.add(r.target);
    }
  }).observe(document, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ["style"] });

  const tick = () => {
    try {
      readAnimations();
      if (dirty.size) readStyles(performance.now());
    } catch { /* never break the page being recorded */ }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  (window as unknown as { __motionlens: () => RawCapture }).__motionlens = () => ({
    origin: performance.timeOrigin,
    animations,
    tracks: [...tracks.values()].flatMap((t) => Object.values(t)),
    // Set up but never started, as of now: paused until something (usually scrolling) plays them.
    waiting: document.getAnimations().filter((a) => a.startTime === null && a.playState === "paused").length,
  });
}

export const NAMED: [string, [number, number, number, number]][] = [
  ["linear", [0, 0, 1, 1]],
  ["ease", [0.25, 0.1, 0.25, 1]],
  ["ease-in", [0.42, 0, 1, 1]],
  ["ease-out", [0, 0, 0.58, 1]],
  ["ease-in-out", [0.42, 0, 0.58, 1]],
  ["cubic-bezier(0.5, 1, 0.89, 1)", [0.5, 1, 0.89, 1]],
  ["cubic-bezier(0.25, 1, 0.5, 1)", [0.25, 1, 0.5, 1]],
  ["cubic-bezier(0.22, 1, 0.36, 1)", [0.22, 1, 0.36, 1]],
  ["cubic-bezier(0.16, 1, 0.3, 1)", [0.16, 1, 0.3, 1]],
  ["cubic-bezier(0.33, 1, 0.68, 1)", [0.33, 1, 0.68, 1]],
  ["cubic-bezier(0.65, 0, 0.35, 1)", [0.65, 0, 0.35, 1]],
  ["cubic-bezier(0.76, 0, 0.24, 1)", [0.76, 0, 0.24, 1]],
  ["cubic-bezier(0.32, 0, 0.67, 0)", [0.32, 0, 0.67, 0]],
  ["cubic-bezier(0.34, 1.56, 0.64, 1)", [0.34, 1.56, 0.64, 1]],
];

/**
 * Split a sampled value into moves, and name the curve each one follows.
 * `base` is the value before the first sample, if known: a script's first write is already a frame
 * into its move, so the resting value is the move's real start.
 */
export function fitTrack(samples: [number, number][], base?: number) {
  const moves: { start: number; duration: number; from: number; to: number; easing: string }[] = [];
  let run: [number, number][] = [];
  let rest = base;
  const flush = () => {
    let pts = run;
    run = [];
    const prev = rest;
    rest = pts.length ? pts[pts.length - 1][1] : rest;
    if (pts.length < 5) return;
    const span0 = Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]));
    const [first, second] = pts;
    const gaps = pts.slice(1).map((p, i) => p[0] - pts[i][0]).sort((x, y) => x - y);
    const half = gaps[gaps.length >> 1] / 2;
    const toward = pts[pts.length - 1][1] - first[1];
    // Only when the resting value sits a small step behind the first sample, on the side the move came from.
    // The move began somewhere in the frame before that sample: half a frame is the expected point.
    if (prev !== undefined && prev !== first[1] && first[1] !== second[1] &&
        Math.abs(first[1] - prev) <= span0 * 0.15 && (first[1] - prev) * toward > 0) {
      pts = [[first[0] - half, prev], ...pts];
    }
    const [t0, from] = pts[0];
    const [t1, to] = pts[pts.length - 1];
    const span = Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]));
    if (span < 0.01 || Math.abs(to - from) < span * 0.2 || t1 - t0 < 60) return;
    let best = "", err = Infinity;
    for (const [name, curve] of NAMED) {
      const e = pts.reduce((sum, [t, v]) => sum + Math.abs((v - from) / (to - from) - bezierAt(curve, (t - t0) / (t1 - t0))), 0) / pts.length;
      if (e < err) [best, err] = [name, e];
    }
    const overshoots = pts.some(([, v]) => (v - from) / (to - from) > 1.02);
    moves.push({ start: t0, duration: t1 - t0, from, to, easing: err < 0.05 ? `≈ ${best}` : overshoots ? "spring / overshoot" : `custom, nearest ${best}` });
  };
  for (const s of samples) {
    const last = run[run.length - 1];
    if (last && s[0] - last[0] > 100) flush();
    if (run.length === 1 && run[0][1] === s[1]) run = []; // still waiting to move
    run.push(s);
  }
  flush();
  return moves;
}

const UNIT: Record<string, string> = { translateX: "px", translateY: "px", rotate: "deg" };

/** Epoch ms when the page's first one-shot animation began, if any. */
export function firstMotion(raw: RawCapture): number | null {
  const starts = raw.animations.filter((a) => a.iterations !== "infinite").map((a) => a.start);
  for (const t of raw.tracks) for (const m of fitTrack(t.samples, t.base)) starts.push(m.start);
  return starts.length ? raw.origin + Math.min(...starts) : null;
}

export function summarize(raw: RawCapture, clipStartEpochMs: number, clipMs: number): MeasuredMotion[] {
  const shift = raw.origin - clipStartEpochMs;
  type Row = MeasuredMotion & { group: string; delay?: number };
  const rows: Row[] = [];
  for (const a of raw.animations) {
    for (const p of a.props) {
      rows.push({
        element: a.el, group: a.group, source: a.source, property: p.name, from: p.from, to: p.to,
        start_ms: Math.round(a.start + shift), duration_ms: Math.round(a.duration),
        // CSS puts the curve on keyframes; the Web Animations API may put it on the effect.
        easing: a.easing !== "linear" ? a.easing : p.easing, iterations: a.iterations, delay: a.delay,
      });
    }
  }
  for (const t of raw.tracks) {
    const unit = t.unit ?? UNIT[t.prop] ?? "";
    for (const m of fitTrack(t.samples, t.base)) {
      const n = (v: number) => `${Math.round(v * 100) / 100}${unit}`;
      rows.push({
        element: t.el, group: t.group, source: "js-style", property: t.prop, from: n(m.from), to: n(m.to),
        start_ms: Math.round(m.start + shift), duration_ms: Math.round(m.duration), easing: m.easing, iterations: 1,
      });
    }
  }

  // A one-shot that began before the clip did belongs to something else (the entrance, when filming a hover).
  const inClip = (r: Row) => r.start_ms < clipMs && (r.iterations === "infinite" || r.start_ms >= -100);

  // Siblings doing the same thing one after another are one staggered motion. Siblings numbered
  // apart (#item-8, #item-9) are siblings too.
  const clusters = new Map<string, Row[]>();
  for (const r of foldSides(rows.filter(inClip))) {
    const round = r.source === "js-style" ? Math.round(r.duration_ms / 50) : r.duration_ms;
    const key = [siblingKey(r.group), r.source, r.property, r.from, round, r.easing, r.iterations].join("|");
    clusters.set(key, [...(clusters.get(key) ?? []), r]);
  }
  // Within a cluster, each end value is its own motion; but many siblings each landing on a different
  // number (a scatter fading to random opacities) are one motion with a range.
  const groups: { rows: Row[]; to?: string }[] = [];
  for (const c of clusters.values()) {
    const ends = [...new Set(c.map((r) => r.to))];
    const range = ends.length >= 3 ? spread(ends) : null;
    if (range) groups.push({ rows: c, to: range });
    else for (const end of ends) groups.push({ rows: c.filter((r) => r.to === end) });
  }
  return groups
    .map(({ rows: g, to }): MeasuredMotion => {
      g.sort((a, b) => a.start_ms - b.start_ms);
      const { group: _group, delay: _delay, ...head } = g[0];
      const first = to ? { ...head, to } : head;
      if (g.length === 1) return first;
      const last = g[g.length - 1];
      // Siblings the browser began within a frame or two of each other were started together, and any
      // gap between their actual starts is the browser being busy. Their own delays are the real stagger.
      const begins = g.map((r) => r.start_ms - (r.delay ?? 0));
      const together = g.every((r) => r.delay !== undefined) && Math.max(...begins) - Math.min(...begins) <= 34;
      const spread = together ? last.delay! - g[0].delay! : last.start_ms - first.start_ms;
      const stagger = Math.round(spread / (g.length - 1));
      return { ...first, count: g.length, stagger_ms: stagger };
    })
    .sort((a, b) => a.start_ms - b.start_ms)
    .slice(0, 40);
}

/** "a#item-8.dot" and "a#item-9.dot" are siblings; "h1" and "h2" are not, so the tag keeps its digits. */
const siblingKey = (group: string) => group.replace(/^([a-z][a-z0-9-]*)(.*)$/i, (_, tag: string, rest: string) => tag + rest.replace(/\d+/g, "N"));

const SIDES: [string, string[]][] = [
  ["padding", ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"]],
  ["margin", ["marginTop", "marginRight", "marginBottom", "marginLeft"]],
  ["borderColor", ["borderTopColor", "borderRightColor", "borderBottomColor", "borderLeftColor"]],
  ["borderWidth", ["borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth"]],
  ["borderStyle", ["borderTopStyle", "borderRightStyle", "borderBottomStyle", "borderLeftStyle"]],
  ["borderRadius", ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"]],
  ["inset", ["top", "right", "bottom", "left"]],
];

/** Four sides of one element changing identically, at the same moment, are one shorthand row. */
function foldSides<R extends MeasuredMotion & { group: string }>(rows: R[]): R[] {
  const out = [...rows];
  const at = (r: R) => [r.element, r.source, r.start_ms, r.duration_ms, r.easing, r.iterations, r.from, r.to].join("|");
  for (const [short, longs] of SIDES) {
    const bySpot = new Map<string, R[]>();
    for (const r of out) if (longs.includes(r.property)) bySpot.set(at(r), [...(bySpot.get(at(r)) ?? []), r]);
    for (const same of bySpot.values()) {
      if (!longs.every((l) => same.some((r) => r.property === l))) continue;
      const keep = same.find((r) => r.property === longs[0])!;
      for (const r of same) if (r !== keep) out.splice(out.indexOf(r), 1);
      out[out.indexOf(keep)] = { ...keep, property: short };
    }
  }
  return out;
}

/** "0.12–0.34" when every value is a number in one unit, else null. */
function spread(values: string[]): string | null {
  const parsed = values.map((v) => v.trim().match(/^(-?\d*\.?\d+)([a-z%]*)$/));
  if (parsed.some((m) => !m) || new Set(parsed.map((m) => m![2])).size !== 1) return null;
  const nums = parsed.map((m) => parseFloat(m![1]));
  const unit = parsed[0]![2];
  const fmt = (n: number) => `${Math.round(n * 100) / 100}${unit}`;
  return `${fmt(Math.min(...nums))}–${fmt(Math.max(...nums))}`;
}
