import { execFile } from "node:child_process";
import { readFile, readdir, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { FFMPEG } from "../ffmpeg";
import { getSharp } from "../sharp";
import { getDuration, grabFile, type RepeatResult } from "./video";

const pexecFile = promisify(execFile);

async function fileToUrl(file: string): Promise<string | null> {
  try {
    const b = await readFile(file);
    await unlink(file).catch(() => {});
    return `data:image/jpeg;base64,${b.toString("base64")}`;
  } catch {
    return null;
  }
}

export type Ann = { bbox?: number[]; label?: string; arrow?: string; glyph?: string };
/** `t`: seconds into the clip, when the panel was placed at a known moment. */
export type Frame = { img: string; label: string; t?: number; annotations?: Ann[] };

// Keyword fallback so a glyph is always present even if the model omits it (mirrors the renderer's copy).
function glyphFromLabel(label: string, arrow?: string): string {
  const s = (label || "").toLowerCase();
  if (/\bfinal\b/.test(s)) return "final";
  if (/\b(spin|rotat|loop|infinit|continuous|drift|pulse)\b/.test(s)) return "loop";
  if (/\b(scroll|marquee|ticker|pages?|paging)\b/.test(s)) return "scroll";
  if (/\b(tumbl|drop|fall|plummet)\b/.test(s)) return "drop";
  if (/\b(fade out|fades out|disappear|vanish)\b/.test(s)) return "vanish";
  if (/\b(fade|appear|reveal|blur in|pop in|populate)\b/.test(s)) return "appear";
  if (/\b(overshoot|scale up|grow|expand|enlarge|zoom in)\b/.test(s)) return "grow";
  if (/\b(scale down|shrink|contract|zoom out|collapse)\b/.test(s)) return "shrink";
  if (arrow && arrow !== "none") return "arrow";
  return "appear";
}
export type PlanFrame = { clip_time_s?: number | string; annotations?: Ann[] };

// Tiny perceptual fingerprint (16x16 greyscale) to drop near-identical frames.
async function fingerprint(framePath: string): Promise<Buffer | null> {
  try {
    const sharp = await getSharp();
    return await sharp(framePath).greyscale().resize(16, 16, { fit: "fill" }).raw().toBuffer();
  } catch {
    return null;
  }
}
function tooSimilar(a: Buffer | null, b: Buffer | null): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff += Math.abs(a[i] - b[i]);
  return diff / a.length < 6; // mean abs diff (0-255); <6 ≈ visually the same
}

export async function buildStoryboard(
  videoPath: string,
  opts: {
    plan?: PlanFrame[];
    timeline?: { event?: string }[];
    localize?: (path: string, labels: string[]) => Promise<(number[] | null)[]>;
    rep?: RepeatResult;
  },
): Promise<Frame[]> {
  const dir = tmpdir();
  const base = (videoPath.split("/").pop() || "v").replace(/[^a-z0-9]/gi, "");
  const kept: Buffer[] = [];
  const out: Frame[] = [];
  // add a frame file if it's not a near-duplicate of one already kept; caps at 5
  const tryAdd = async (
    file: string | null,
    label: string,
  ): Promise<void> => {
    if (!file || out.length >= 10) {
      if (file) await unlink(file).catch(() => {});
      return;
    }
    const fp = await fingerprint(file);
    if (fp && kept.some((k) => tooSimilar(k, fp))) {
      await unlink(file).catch(() => {});
      return;
    }
    if (fp) kept.push(fp);
    const img = await fileToUrl(file);
    if (!img) return;
    out.push({ img, label });
  };

  // ANNOTATED: Gemini already picked distinct moments → skip pixel dedup (it over-collapses subtle
  // staggers), but guard against the model placing two panels on the SAME event: drop a planned frame
  // whose caption repeats a kept one, or whose clip_time is within 0.25s of one already taken.
  if (opts.plan && opts.plan.length) {
    const keptTimes: number[] = [];
    const keptLabels = new Set<string>();
    const panels: { t: number; anns: Ann[] }[] = [];
    for (const p of opts.plan) {
      if (panels.length >= 10) break;
      const t = Number(p?.clip_time_s);
      if (!Number.isFinite(t)) continue;
      // a repeated/reversed interaction's echo window is the SAME motion — keep only the canonical panel
      if (opts.rep?.echo_windows?.some(([a, b]) => t >= a && t <= b)) continue;
      const anns = Array.isArray(p?.annotations) ? p.annotations.slice(0, 4) : [];
      const firstLabel = String(anns[0]?.label || "").trim().toLowerCase();
      if (firstLabel && keptLabels.has(firstLabel)) continue;
      if (keptTimes.some((kt) => Math.abs(kt - t) < 0.25)) continue;
      keptTimes.push(t);
      if (firstLabel) keptLabels.add(firstLabel);
      panels.push({ t, anns });
    }
    const built = await Promise.all(
      panels.map(async ({ t, anns }, i): Promise<Frame | null> => {
        const file = await grabFile(videoPath, t, join(dir, `ml-${base}-km${i}.jpg`));
        if (!file) return null;
        // Boxes are re-localized on the full-res still: far tighter than boxes read off the video.
        const labels = anns.map((a) => String(a?.label || ""));
        const boxes = opts.localize ? await opts.localize(file, labels) : [];
        const annotations = anns.map((a, j): Ann => {
          const arrow = typeof a?.arrow === "string" ? a.arrow : undefined;
          const seed = Array.isArray(a?.bbox) ? a.bbox.map(Number) : undefined;
          return { bbox: boxes[j] ?? seed, label: labels[j], arrow, glyph: a?.glyph || glyphFromLabel(labels[j], arrow) };
        });
        const img = await fileToUrl(file);
        return img ? { img, label: annotations[0]?.label || "", t, annotations } : null;
      }),
    );
    out.push(...built.filter((f): f is Frame => !!f));
    if (out.length) return out;
  }

  // PLAIN: initial state + scene-change frames + even fallback, deduped, captioned from timeline
  const duration = await getDuration(videoPath);
  const tl = Array.isArray(opts.timeline) ? opts.timeline : [];
  const candidates: string[] = [];
  const start = await grabFile(videoPath, duration * 0.04, join(dir, `ml-${base}-s.jpg`));
  if (start) candidates.push(start);
  const scenePrefix = `mlsc-${base}-`;
  try {
    await pexecFile(FFMPEG, [
      "-i", videoPath, "-vf", "select='gt(scene,0.05)',scale='min(1080,iw)':-2",
      "-fps_mode", "vfr", "-frames:v", "9", "-q:v", "2", "-y",
      join(dir, `${scenePrefix}%03d.jpg`),
    ]);
    const files = (await readdir(dir)).filter((f) => f.startsWith(scenePrefix)).sort();
    for (const f of files) candidates.push(join(dir, f));
  } catch {}
  if (candidates.length < 3) {
    for (const c of candidates) await unlink(c).catch(() => {});
    candidates.length = 0;
    for (let i = 0; i < 6; i++) {
      const f = await grabFile(videoPath, (duration * (i + 0.5)) / 6, join(dir, `ml-${base}-ev${i}.jpg`));
      if (f) candidates.push(f);
    }
  }
  for (const file of candidates) await tryAdd(file, "");
  return out.map((f, i) => ({ img: f.img, label: String(tl[i]?.event || `Moment ${i + 1}`) }));
}
