// Precision-only check: is an ambiguous motion a scale, a slide, a camera pan or a reveal?
import { tmpdir } from "node:os";
import { join } from "node:path";
import { grabFile, type Span } from "./video";

const MICRO_PASS_MAX = 3;
const AMBIG_RE = /keyboard|panel|sheet|drawer|tray|bracket|viewport|pan|scroll|widen|expand|grow|slide|zoom|reveal/i;

/* eslint-disable @typescript-eslint/no-explicit-any */
// align a motion (has duration_ms but no start time) to a BURST/STEADY span window
export function windowFor(m: any, spans: Span[], duration: number): { t0: number; t1: number } | null {
  const dur = (Number(m?.duration_ms) || 0) / 1000;
  const start = Number(m?.start_ms) / 1000;
  if (dur > 0 && start >= 0 && start < duration) return { t0: start, t1: Math.min(duration, start + dur) };
  const events = spans.filter((s) => s.kind !== "SETTLE");
  if (events.length) {
    const hit = events.find((s) => dur === 0 || ((s.t1 - s.t0) >= dur * 0.5 && (s.t1 - s.t0) <= dur * 2.5));
    if (hit) return { t0: hit.t0, t1: hit.t1 };
    return { t0: events[0].t0, t1: events[0].t1 };
  }
  if (dur > 0 && dur < duration) { const t0 = Math.max(0, (duration - dur) / 2); return { t0, t1: t0 + dur }; }
  return null;
}
// only escalate genuinely ambiguous scale/slide transforms — bounds cost to ≤MICRO_PASS_MAX calls
export function pickMechanicCandidates(motion: any[], spans: Span[], duration: number): number[] {
  const cand: { i: number; rank: number }[] = [];
  for (let i = 0; i < motion.length; i++) {
    const m = motion[i];
    if (!["transform", "camera", "reveal"].includes(String(m?.motion_class))) continue;
    if (!["scale", "slide"].includes(String(m?.change))) continue;
    const ambiguous = m?.confidence !== "high" || m?.inferred === true || AMBIG_RE.test(`${m?.element} ${m?.from} ${m?.to}`);
    if (!ambiguous) continue;
    if (windowFor(m, spans, duration) == null) continue;
    const rank = (m?.layer === "primary" ? 0 : 100)
      + (m?.confidence === "low" ? 0 : m?.confidence === "medium" ? 10 : 20)
      + Math.max(0, 50 - Math.round((Number(m?.duration_ms) || 0) / 100));
    cand.push({ i, rank });
  }
  return cand.sort((a, b) => a.rank - b.rank).slice(0, MICRO_PASS_MAX).map((c) => c.i);
}
export async function grabMechanicStills(videoPath: string, w: { t0: number; t1: number }, base: string, idx: number) {
  const span = Math.max(0.001, w.t1 - w.t0);
  const ts = [w.t0 + span * 0.1, w.t0 + span * 0.5, w.t0 + span * 0.9]; // START / MID / END insets
  return Promise.all(ts.map((tt, k) => grabFile(videoPath, tt, join(tmpdir(), `ml-mech-${base}-${idx}-${k}.jpg`))));
}
// merge the verdict back into the motion entry; returns "drop" to delete an over-reported motion
export function applyMechanic(m: any, v: any): "patch" | "drop" | "skip" {
  if (!v?.mechanic || v.confidence === "low") return "skip";
  if (v.mechanic === "none") return v.confidence === "high" ? "drop" : "skip";
  if (v.mechanic === "scale") { m.change = "scale"; m.motion_class = "transform"; }
  else if (v.mechanic === "slide") { m.change = "slide"; m.motion_class = "transform"; }
  else if (v.mechanic === "camera") {
    m.change = "slide"; m.motion_class = "camera";
    if (!/viewport|pan/i.test(`${m.from} ${m.to}`)) m.to = `viewport pans ${v.direction || ""}`.trim();
  } else if (v.mechanic === "reveal") { m.motion_class = "reveal"; }
  if (v.direction && v.direction !== "none") m.direction = v.direction;
  if (v.from && v.mechanic !== "camera") m.from = v.from;
  if (v.to && v.mechanic !== "camera") m.to = v.to;
  const ord: Record<string, number> = { low: 0, medium: 1, high: 2 };
  if ((ord[v.confidence] ?? 0) >= (ord[m.confidence] ?? 0)) m.confidence = v.confidence;
  m.inferred = false; // graduates from guess → multi-frame observed
  return "patch";
}
/* eslint-enable @typescript-eslint/no-explicit-any */
