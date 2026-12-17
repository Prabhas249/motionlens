// npm run bench -- [--model=a,b] [--mode=annotated|precision] [--runs=1]
// Scores blueprints against clips with known timings. Costs a few cents per model.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer-core";
import { analyze, keysFromEnv, type Blueprint, type Mode } from "../lib/engine";
import { MAIN_MODELS } from "../lib/engine/models";
import { bezierAt } from "../lib/engine/easing";
import { FFMPEG } from "../lib/ffmpeg";
import { FIXTURES, type Fixture, type Truth } from "./fixtures";

const arg = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const CLIPS = join(__dirname, "clips");
const FPS = 60;

async function render(fixtures: Fixture[]) {
  mkdirSync(CLIPS, { recursive: true });
  const missing = fixtures.filter((f) => !existsSync(join(CLIPS, `${f.name}.mp4`)));
  if (!missing.length) return;
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    headless: true,
    defaultViewport: { width: 960, height: 600 },
  });
  for (const f of missing) {
    const dir = mkdtempSync(join(tmpdir(), "ml-bench-"));
    const page = await browser.newPage();
    await page.setContent(f.html);
    const n = Math.round((f.ms / 1000) * FPS);
    for (let i = 0; i < n; i++) {
      await page.evaluate((t) => {
        for (const a of document.getAnimations()) {
          a.pause();
          a.currentTime = t;
        }
      }, (i * 1000) / FPS);
      await page.screenshot({ path: join(dir, `${String(i).padStart(4, "0")}.png`) as `${string}.png` });
    }
    execFileSync(FFMPEG, ["-y", "-framerate", String(FPS), "-i", join(dir, "%04d.png"), "-pix_fmt", "yuv420p", "-crf", "16", join(CLIPS, `${f.name}.mp4`)], { stdio: "ignore" });
    rmSync(dir, { recursive: true });
    await page.close();
    console.log(`rendered ${f.name}`);
  }
  await browser.close();
}

/** Mean gap between two easing curves, 0 = identical. */
export function easingGap(a: number[], b: number[]) {
  let sum = 0;
  for (let i = 1; i < 20; i++) sum += Math.abs(bezierAt(a, i / 20) - bezierAt(b, i / 20));
  return sum / 19;
}

type Score = { found: number; start: number[]; dur: number[]; ease: number[]; stagger: number[] };
function score(bp: Blueprint, truth: Truth[], into: Score) {
  for (const t of truth) {
    const hits = (bp.motion ?? []).filter((m) => t.match.test(m.element ?? "") && t.change.includes(m.change ?? ""));
    if (!hits.length) continue;
    into.found++;
    const m = hits.reduce((a, b) => (Math.abs((b.start_ms ?? 1e9) - t.start) < Math.abs((a.start_ms ?? 1e9) - t.start) ? b : a));
    into.start.push(Math.abs((m.start_ms ?? 0) - t.start));
    into.dur.push(Math.abs((m.duration_ms ?? 0) - t.duration) / t.duration);
    into.ease.push(m.bezier?.length === 4 ? easingGap(m.bezier, t.bezier) : 1);
    if (t.stagger) into.stagger.push(Math.abs((m.stagger_ms ?? 0) - t.stagger));
  }
}
const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN);

async function main() {
  const keys = keysFromEnv();
  const mode = arg("mode", "annotated") as Mode;
  const runs = Number(arg("runs", "1"));
  await render(FIXTURES);
  const total = FIXTURES.reduce((n, f) => n + f.truth.length, 0) * runs;
  const table: Record<string, unknown>[] = [];
  for (const model of arg("model", MAIN_MODELS[0]).split(",")) {
    const s: Score = { found: 0, start: [], dur: [], ease: [], stagger: [] };
    const secs: number[] = [];
    let usd = 0, retries = 0, failed = 0;
    const jobs = FIXTURES.flatMap((f) => Array.from({ length: runs }, (_, run) => async () => {
        const t0 = Date.now();
        try {
          const r = await analyze({ keys, models: [model], mode, videoPath: join(CLIPS, `${f.name}.mp4`) });
          secs.push((Date.now() - t0) / 1000);
          usd += r.usage.usd;
          retries += r.usage.retries;
          score(r.blueprint, f.truth, s);
          writeFileSync(join(CLIPS, `${f.name}.${model.replace(/\//g, "_")}.${mode}.${run}.json`), JSON.stringify(r.blueprint, null, 2));
        } catch (e) {
          failed++;
          console.error(`${model} ${f.name}: ${String((e as Error).message).slice(0, 160)}`);
        }
      }));
    if (process.argv.includes("--parallel")) await Promise.all(jobs.map((j) => j()));
    else for (const j of jobs) await j();
    table.push({
      model, mode,
      found: `${s.found}/${total}`,
      "start err ms": Math.round(mean(s.start)),
      "duration err %": Math.round(mean(s.dur) * 100),
      "easing gap": mean(s.ease).toFixed(3),
      "stagger err ms": Math.round(mean(s.stagger)),
      "sec/run": mean(secs).toFixed(0),
      "$/run": (usd / Math.max(1, secs.length)).toFixed(4),
      retries, failed,
    });
  }
  console.table(table);
}
if (require.main === module) void main();
