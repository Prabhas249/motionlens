// Deterministic measurements on the clip: ffmpeg plus arithmetic, no model calls.
import { execFile } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { FFMPEG } from "../ffmpeg";

const pexecFile = promisify(execFile);

export async function getDuration(videoPath: string): Promise<number> {
  try {
    // ffmpeg prints "Duration: HH:MM:SS.ss" to stderr while reading the header.
    // With no output file it exits non-zero, so we read stderr off the rejection.
    // (Avoids bundling a second ffprobe binary — ffmpeg-static is ffmpeg-only.)
    const out = await pexecFile(FFMPEG, ["-hide_banner", "-i", videoPath]).then(
      (r) => r.stderr,
      (e: { stderr?: string }) => e?.stderr || "",
    );
    const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(out);
    if (m) {
      const d = (+m[1]) * 3600 + (+m[2]) * 60 + parseFloat(m[3]);
      if (isFinite(d) && d > 0) return d;
    }
  } catch {}
  return 3;
}

// Deterministic motion-energy timeline — measured from the PIXELS, no model. ffmpeg diffs consecutive
// frames (tblend difference) and reports the average luma of each diff = how much moved at that instant.
// We turn that 1-D curve into labelled spans: BURST = a discrete animation event, STEADY = sustained
// low-but-constant motion = a continuous/looping animation, SETTLE = held/still. This gives Gemini a
// TEMPORAL GROUND TRUTH to anchor its timeline + storyboard events on, instead of inferring event
// boundaries purely from frames — which is exactly where "rotates past 135°" / per-cycle captions come
// from. Best-effort: returns null on any failure so the pipeline is unaffected.
export type Span = { kind: "BURST" | "STEADY" | "SETTLE"; t0: number; t1: number };
export type EnergyResult = { text: string; spans: Span[]; samples: { t: number; e: number }[] };
export async function motionEnergy(videoPath: string): Promise<EnergyResult | null> {
  try {
    const { stdout, stderr } = await pexecFile(
      FFMPEG,
      [
        "-i", videoPath,
        "-vf", "fps=20,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-",
        "-an", "-f", "null", "-",
      ],
      { maxBuffer: 1024 * 1024 * 32 },
    );
    const text = `${stdout}\n${stderr}`;
    const samples: { t: number; e: number }[] = [];
    let curT: number | null = null;
    for (const line of text.split("\n")) {
      const tm = line.match(/pts_time:([0-9.]+)/);
      if (tm) { curT = parseFloat(tm[1]); continue; }
      const em = line.match(/YAVG=([0-9.]+)/);
      if (em && curT != null) { samples.push({ t: curT, e: parseFloat(em[1]) }); curT = null; }
    }
    if (samples.length < 5) return null;
    const t = samples.map((s) => s.t);
    const e = samples.map((s) => s.e);
    const dt = (t[t.length - 1] - t[0]) / (t.length - 1) || 0.05;

    // Scale-free thresholds from THIS clip's own distribution (no hardcoded luma values, so they port
    // across clips of any contrast). The energy is heavily right-skewed (a few big transitions dwarf
    // subtle drift), so we use three bands: floor = true stillness, a "moving" threshold just above it,
    // and a "burst" threshold for discrete events.
    const sorted = [...e].sort((a, b) => a - b);
    const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))))];
    const peak = q(1) || 1;
    const floor = Math.max(q(0.06), peak * 0.01);
    const mThr = Math.max(floor * 1.5, peak * 0.015); // "something is moving"
    const bThr = Math.max(peak * 0.16, q(0.82), mThr * 3); // "a big discrete event"

    // per-sample level (0 still / 1 sustained motion / 2 burst), median-5 smoothed to kill noise
    let lvl: number[] = e.map((v) => (v >= bThr ? 2 : v > mThr ? 1 : 0));
    lvl = lvl.map((v, i) => {
      const w = [lvl[i - 2] ?? v, lvl[i - 1] ?? v, v, lvl[i + 1] ?? v, lvl[i + 2] ?? v].sort((a, b) => a - b);
      return w[2];
    });

    // contiguous runs → merge tiny ones into the previous span
    type Run = { l: number; t0: number; t1: number };
    const runs: Run[] = [];
    let i = 0;
    while (i < lvl.length) {
      let j = i;
      while (j < lvl.length && lvl[j] === lvl[i]) j++;
      runs.push({ l: lvl[i], t0: t[i], t1: (t[j - 1] ?? t[i]) + dt });
      i = j;
    }
    const merged: Run[] = [];
    for (const r of runs) {
      if (merged.length && r.t1 - r.t0 < 0.25) merged[merged.length - 1].t1 = r.t1;
      else merged.push({ ...r });
    }

    // label; a short sub-burst run is an event tail (call it BURST), a sustained one is a loop (STEADY)
    let out = merged.map((r) => {
      const d = r.t1 - r.t0;
      const kind = r.l === 2 ? "BURST" : r.l === 1 ? (d >= 0.7 ? "STEADY" : "BURST") : "SETTLE";
      return { kind, t0: r.t0, t1: r.t1 };
    });
    // a brief SETTLE dip flanked by motion is just a trough in a loop, not a real hold → fold into STEADY
    for (let k = 1; k < out.length - 1; k++) {
      if (out[k].kind === "SETTLE" && out[k].t1 - out[k].t0 < 0.9 && out[k - 1].kind !== "SETTLE" && out[k + 1].kind !== "SETTLE")
        out[k].kind = "STEADY";
    }
    out = out.filter((r) => r.t1 - r.t0 >= 0.15);
    const fin: typeof out = [];
    for (const r of out) {
      if (fin.length && fin[fin.length - 1].kind === r.kind) fin[fin.length - 1].t1 = r.t1;
      else fin.push({ ...r });
    }
    if (!fin.length) return null;
    const summaryText = fin.slice(0, 12).map((r) => `- ${r.t0.toFixed(2)}–${r.t1.toFixed(2)}s  ${r.kind}`).join("\n");
    return { text: summaryText, spans: fin as Span[], samples };
  } catch {
    return null;
  }
}

// Adaptive Keyframe Fusion — pick the few EVENT-based moments worth a sharp full-res still: the initial
// state, each BURST's onset + peak, each SETTLE, and the final frame. Event-based beats time-based — 5-8 of
// these are worth 100 uniform screenshots. Reuses the motion-energy spans; no new detector.
export function pickKeyframeTimes(energy: EnergyResult | null, dur: number, max: number): number[] {
  const lo = 0.02;
  const hi = Math.max(0.1, dur - 0.05);
  const clamp = (x: number) => Math.max(lo, Math.min(hi, x));
  const times: number[] = [clamp(dur * 0.03), clamp(dur * 0.97)]; // initial + final settled
  if (energy?.spans?.length) {
    for (const s of energy.spans) {
      if (s.kind === "BURST") {
        times.push(clamp(s.t0)); // onset — entry / stack forming
        const within = energy.samples.filter((p) => p.t >= s.t0 && p.t <= s.t1);
        if (within.length) times.push(clamp(within.reduce((a, b) => (b.e > a.e ? b : a), within[0]).t)); // peak burst
      } else if (s.kind === "SETTLE") {
        times.push(clamp((s.t0 + s.t1) / 2)); // a held / settled state
      }
    }
  } else {
    for (const f of [0.2, 0.4, 0.6, 0.8]) times.push(clamp(dur * f)); // no energy → uniform fallback
  }
  const sorted = [...times].sort((a, b) => a - b);
  const out: number[] = [];
  for (const t of sorted) if (!out.length || t - out[out.length - 1] >= 0.2) out.push(t); // drop near-dupes
  if (out.length > max) {
    const step = (out.length - 1) / (max - 1); // keep the most spread-out
    return Array.from({ length: max }, (_, i) => out[Math.round(i * step)]);
  }
  return out;
}

// Deterministic repeat/reverse detector — pure math over the motion-energy curve, no model, no new deps.
// Demos often perform the same interaction twice or forward-then-back; this finds that so the engine
// describes it ONCE and the storyboard skips the duplicate panel (deterministically, not via the prompt).
export type RepeatResult = {
  hint: string | null;
  period_s?: number;
  repeat_count?: number;
  reversed?: boolean;
  canonical_window?: [number, number];
  echo_windows?: [number, number][];
};
function normSlice(e: number[], a: number, b: number): number[] {
  const s = e.slice(a, b);
  const m = s.reduce((x, y) => x + y, 0) / (s.length || 1);
  let ss = 0;
  const c = s.map((v) => { const d = v - m; ss += d * d; return d; });
  const n = Math.sqrt(ss) || 1;
  return c.map((v) => v / n);
}
function maxNCC(a: number[], b: number[], reversed = false): number {
  const A = reversed ? [...a].reverse() : a;
  const len = Math.min(A.length, b.length);
  if (len < 3) return 0;
  let best = 0;
  const maxLag = Math.floor(len * 0.4);
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < len; i++) {
      const ai = A[i], bi = b[i + lag];
      if (bi === undefined) continue;
      dot += ai * bi; na += ai * ai; nb += bi * bi;
    }
    best = Math.max(best, dot / (Math.sqrt(na * nb) || 1));
  }
  return best;
}
export function detectRepeats(samples: { t: number; e: number }[], spans: Span[]): RepeatResult {
  const N = samples.length;
  if (N < 12) return { hint: null };
  const t = samples.map((s) => s.t);
  const e = samples.map((s) => s.e);
  const fps = (N - 1) / (t[N - 1] - t[0] || 1);
  const dur = t[N - 1] - t[0];

  // STAGE 1: normalized autocorrelation → evenly-spaced repeats + period
  const mean = e.reduce((a, b) => a + b, 0) / N;
  const x = e.map((v) => v - mean);
  const denom0 = x.reduce((a, b) => a + b * b, 0) || 1;
  const minLag = Math.max(2, Math.round(0.3 * fps));
  const maxLag = Math.floor(N / 2);
  const r: number[] = new Array(maxLag + 1).fill(0);
  for (let k = minLag; k <= maxLag; k++) {
    let acc = 0;
    for (let i = 0; i + k < N; i++) acc += x[i] * x[i + k];
    r[k] = acc / denom0;
  }
  let kStar = -1, rStar = 0, pastTrough = false;
  for (let k = minLag; k < maxLag; k++) {
    if (!pastTrough && r[k] < 0) pastTrough = true;
    if (!pastTrough) continue;
    if (r[k] > r[k - 1] && r[k] >= r[k + 1] && r[k] > rStar) { rStar = r[k]; kStar = k; }
  }
  let period_s: number | undefined, repeat_count: number | undefined;
  if (kStar > 0 && rStar >= 0.55) {
    period_s = kStar / fps;
    repeat_count = Math.round(dur / period_s);
  }

  // STAGE 2: segment self-similarity (matched filter, forward + reversed). Energy-only matching can
  // over-merge SEMANTICALLY-DISTINCT transitions that happen to share an energy shape, so we keep two
  // tiers: a SOFT match (≥0.78, similar length) only INFORMS the advisory prompt hint; a STRICT match
  // (≥0.9, near-equal length) is the only thing allowed to HARD-SKIP a storyboard panel (no false drops).
  const ev = spans.filter((s) => s.kind === "BURST");
  const idxAt = (tt: number) => Math.max(0, Math.min(N - 1, Math.round((tt - t[0]) * fps)));
  const wins = ev.map((s) => [idxAt(s.t0), idxAt(s.t1)] as [number, number]).filter(([a, b]) => b - a >= 3);
  let reversed = false, anyRepeat = false;
  let canonical_window: [number, number] | undefined;
  const echo_windows: [number, number][] = [];
  for (let i = 0; i < wins.length; i++) {
    for (let j = i + 1; j < wins.length; j++) {
      const durI = wins[i][1] - wins[i][0], durJ = wins[j][1] - wins[j][0];
      const dr = Math.max(durI, durJ) / Math.max(1, Math.min(durI, durJ));
      if (dr > 1.7) continue; // very different lengths = different interactions, not a repeat
      const A = normSlice(e, wins[i][0], wins[i][1]);
      const B = normSlice(e, wins[j][0], wins[j][1]);
      const fwd = maxNCC(A, B, false);
      const rev = maxNCC(A, B, true);
      const best = Math.max(fwd, rev);
      if (best < 0.78) continue;
      anyRepeat = true;
      canonical_window ??= [t[wins[i][0]], t[wins[i][1]]];
      if (rev > fwd + 0.05) {
        const between = spans.some((s) => s.kind === "SETTLE" && s.t0 >= t[wins[i][1]] - 0.05 && s.t1 <= t[wins[j][0]] + 0.05);
        if (between || rev > fwd + 0.15) reversed = true;
      }
      if (best >= 0.9 && dr <= 1.2) echo_windows.push([t[wins[j][0]], t[wins[j][1]]]); // near-identical only
    }
  }
  const isLoop = !!period_s && spans.some((s) => s.kind === "STEADY" && s.t1 - s.t0 >= 0.7);

  // STAGE 3: BURST-cadence fallback (autocorr null but ≥3 evenly-spaced bursts)
  if (!period_s && repeat_count == null && ev.length >= 3) {
    const onsets = ev.map((s) => s.t0);
    const gaps = onsets.slice(1).map((o, i) => o - onsets[i]);
    const gMean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const even = gaps.every((g) => Math.abs(g - gMean) / (gMean || 1) <= 0.2);
    if (even && gMean > 0.3) { period_s = gMean; repeat_count = ev.length; }
  }

  let hint: string | null = null;
  if (anyRepeat) {
    hint = `a transition appears MORE THAN ONCE${reversed ? " and one leg plays REVERSED (forward-then-back)" : ""}. Describe each shared interaction EXACTLY ONCE; the return leg is the SAME motion reversed (swap from/to, same easing/duration), not a new motion. Do NOT emit near-duplicate motions or storyboard panels for the echoes — but DO keep genuinely distinct transitions separate.`;
  } else if (isLoop) {
    hint = `one seamless LOOP, period ~${period_s!.toFixed(2)}s (continuous — never describe per-cycle)`;
  } else if (period_s && (repeat_count ?? 0) >= 2) {
    hint = `same ~${period_s.toFixed(2)}s transition repeats ${repeat_count}× (one interaction, not ${repeat_count})`;
  }
  return { hint, period_s, repeat_count, reversed, canonical_window, echo_windows };
}

export async function grabFile(videoPath: string, t: number, out: string): Promise<string | null> {
  try {
    await pexecFile(FFMPEG, [
      "-ss", Math.max(0, t).toFixed(2), "-i", videoPath, "-frames:v", "1",
      "-vf", "scale='min(1080,iw)':-2", "-q:v", "2", "-y", out,
    ]);
    // Seeking at/past the end of the clip writes ZERO frames but still exits 0
    // — verify the frame actually exists before reporting success, or callers
    // ENOENT on a path that was never written.
    await stat(out);
    return out;
  } catch {
    return null;
  }
}

const DENSE_FPS = 30;

/** When to sample: a steady baseline, with the rest of the budget spent inside bursts. */
export function denseTimes(spans: Span[], duration: number, max = 60): number[] {
  const base = Math.max(0.25, duration / (max / 2));
  const times = new Set<number>();
  const add = (t: number) => times.add(Math.round(Math.min(t, duration - 0.02) * DENSE_FPS));
  for (let t = 0; t < duration; t += base) add(t);
  add(duration);
  const bursts = spans.filter((s) => s.kind === "BURST");
  const total = bursts.reduce((n, s) => n + s.t1 - s.t0, 0);
  if (total > 0) {
    const step = Math.max(1 / DENSE_FPS, total / Math.max(1, max - times.size - bursts.length));
    for (const s of bursts) for (let t = s.t0; t <= s.t1; t += step) add(t);
  }
  return [...times].sort((a, b) => a - b).slice(0, max + 8).map((n) => n / DENSE_FPS);
}

/** The clip as stills, for models that can't watch video. */
export async function denseFrames(videoPath: string, spans: Span[], duration: number) {
  const dir = await mkdtemp(join(tmpdir(), "ml-frames-"));
  try {
    await pexecFile(FFMPEG, ["-i", videoPath, "-vf", `fps=${DENSE_FPS},scale='min(768,iw)':-2`, "-q:v", "4", join(dir, "%05d.jpg")]);
    const files = (await readdir(dir)).sort();
    const picked = new Set(denseTimes(spans, duration).map((t) => Math.min(files.length - 1, Math.round(t * DENSE_FPS))));
    return await Promise.all([...picked].map(async (i) => ({ t: i / DENSE_FPS, data: await readFile(join(dir, files[i])) })));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
