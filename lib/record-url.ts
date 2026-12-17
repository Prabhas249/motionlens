import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { FFMPEG } from "@/lib/ffmpeg";
import { firstMotion, installRecorder, summarize, type RawCapture } from "@/lib/engine/capture";
import type { MeasuredMotion } from "@/lib/engine/types";
import { assertPublicUrl } from "@/lib/safe-url";

const pexecFile = promisify(execFile);

// Record a live web page into an mp4 with REAL frame timing (the whole product
// depends on timing fidelity, so frames are stamped with CDP timestamps and
// assembled through ffmpeg's concat demuxer with per-frame durations — not a
// naive constant-fps dump).
//
// Serverless: @sparticuz/chromium provides the Linux binary on Vercel; local
// dev falls back to desktop Chrome.
//
// While the page is filmed, a recorder inside it also reads the real durations,
// easings and delays (see engine/capture.ts).
export type Interaction = "load" | "scroll" | "hover" | "click";
export type RecordOptions = { seconds: number; interaction?: Interaction; selector?: string; mobile?: boolean };
export type Recording = { video: Buffer; measured: MeasuredMotion[] };

export async function recordUrl(url: string, opts: RecordOptions): Promise<Recording> {
  const { seconds, interaction = "load", selector, mobile = false } = opts;
  const width = mobile ? 390 : 1440;
  const height = mobile ? 844 : 900;
  // deferred imports keep these heavy deps out of every other route's graph
  const puppeteer = await import("puppeteer-core");
  const dir = await mkdtemp(join(tmpdir(), "mlrec-"));
  let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;
  try {
    let executablePath: string;
    let args: string[] = [];
    if (process.platform === "linux") {
      const chromium = (await import("@sparticuz/chromium")).default;
      executablePath = await chromium.executablePath();
      args = chromium.args;
    } else {
      executablePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
      args = ["--headless=new", "--no-sandbox"];
    }
    browser = await puppeteer.launch({
      executablePath,
      args: [...args, "--hide-scrollbars", "--mute-audio"],
      headless: true,
      defaultViewport: { width, height, isMobile: mobile, hasTouch: mobile },
    });
    const page = await browser.newPage();
    // The page (and anything it redirects to or embeds) may only reach public
    // http(s) hosts — never localhost, the metadata address or a private network.
    await page.setRequestInterception(true);
    const verdicts = new Map<string, Promise<boolean>>();
    page.on("request", (req) => {
      const target = req.url();
      if (target.startsWith("data:") || target.startsWith("blob:")) {
        req.continue().catch(() => {});
        return;
      }
      let origin = "";
      try {
        origin = new URL(target).origin;
      } catch {
        req.abort().catch(() => {});
        return;
      }
      let verdict = verdicts.get(origin);
      if (!verdict) {
        verdict = assertPublicUrl(target).then(() => true, () => false);
        verdicts.set(origin, verdict);
      }
      verdict.then((ok) => (ok ? req.continue() : req.abort("blockedbyclient")).catch(() => {}));
    });
    // tsx/esbuild wrap named functions in a __name helper that doesn't exist in the page.
    await page.evaluateOnNewDocument("globalThis.__name = (f) => f");
    await page.evaluateOnNewDocument(installRecorder);

    // CDP screencast: frames arrive only when pixels change, each with a
    // monotonic timestamp — exactly what we need for true durations.
    const all: { data: string; ts: number }[] = [];
    const cdp = await page.createCDPSession();
    cdp.on("Page.screencastFrame", (ev: { data: string; metadata: { timestamp?: number }; sessionId: number }) => {
      all.push({ data: ev.data, ts: ev.metadata.timestamp || 0 });
      cdp.send("Page.screencastFrameAck", { sessionId: ev.sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", {
      format: "jpeg",
      quality: 72,
      maxWidth: width,
      maxHeight: height,
      everyNthFrame: 1,
    });
    // Filming starts before navigation, so the first frames of an entrance are never lost.
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 });

    let clipStart: number; // epoch ms
    if (interaction === "load") {
      clipStart = await page.evaluate(async () => {
        for (let i = 0; i < 100; i++) {
          const fcp = performance.getEntriesByName("first-contentful-paint")[0];
          if (fcp) return performance.timeOrigin + fcp.startTime - 50;
          await new Promise((r) => setTimeout(r, 50));
        }
        return Date.now();
      });
    } else {
      await new Promise((r) => setTimeout(r, 2500)); // let the entrance finish first
      const target = interaction === "scroll" ? null : await page.$(selector || "a, button");
      if (interaction !== "scroll" && !target) throw new Error(`Nothing on the page matches "${selector}".`);
      await target?.scrollIntoView();
      await new Promise((r) => setTimeout(r, 300));
      clipStart = Date.now();
      await new Promise((r) => setTimeout(r, 300)); // a beat of rest before the action
      if (interaction === "hover") await target!.hover();
      else if (interaction === "click") await target!.click();
      else {
        // Real wheel events, so smooth-scroll libraries and scroll-linked effects respond.
        await page.mouse.move(width / 2, height / 2);
        const end = Date.now() + (seconds - 1) * 1000;
        while (Date.now() < end) {
          await page.mouse.wheel({ deltaY: 60 });
          await new Promise((r) => setTimeout(r, 50));
        }
      }
    }
    const left = clipStart + seconds * 1000 - Date.now();
    if (left > 0) await new Promise((r) => setTimeout(r, left));
    await cdp.send("Page.stopScreencast").catch(() => {});
    let raw = await page
      .evaluate(() => (window as unknown as { __motionlens?: () => RawCapture }).__motionlens?.() ?? null)
      .catch(() => null);
    await browser.close();
    browser = null;

    // A busy page can report its first paint late; never start after the entrance has.
    // The page could have tampered with the recorder, so a bad reading only costs the measurements.
    try {
      const first = interaction === "load" && raw ? firstMotion(raw) : null;
      if (first !== null && first > clipStart - 5000) clipStart = Math.min(clipStart, first - 50);
    } catch {
      raw = null;
    }

    // Keep the last frame painted before the clip starts: it is what was on screen at 0ms.
    const t0 = clipStart / 1000;
    const before = all.filter((f) => f.ts <= t0).pop();
    const frames = [...(before ? [{ ...before, ts: t0 }] : []), ...all.filter((f) => f.ts > t0)];
    if (frames.length < 5) throw new Error("The page produced almost no visual changes to record.");
    const epoch = before ? clipStart : frames[0].ts * 1000;

    // Assemble with real per-frame durations (concat demuxer).
    const lines: string[] = [];
    for (let i = 0; i < frames.length; i++) {
      const name = `f${String(i).padStart(4, "0")}.jpg`;
      await writeFile(join(dir, name), Buffer.from(frames[i].data, "base64"));
      const dur = i < frames.length - 1 ? Math.max(0.01, frames[i + 1].ts - frames[i].ts) : 0.1;
      lines.push(`file '${name}'`, `duration ${dur.toFixed(4)}`);
    }
    lines.push(`file 'f${String(frames.length - 1).padStart(4, "0")}.jpg'`); // concat quirk: repeat last
    await writeFile(join(dir, "list.txt"), lines.join("\n"));
    const out = join(dir, "rec.mp4");
    await pexecFile(FFMPEG, [
      "-y", "-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"),
      "-t", String(seconds),
      "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p",
      "-c:v", "libx264", "-crf", "23", "-preset", "veryfast",
      "-movflags", "+faststart", "-an", out,
    ]);
    let measured: MeasuredMotion[] = [];
    try {
      if (raw) measured = summarize(raw, epoch, seconds * 1000);
    } catch (e) {
      console.warn("[record] couldn't read the page's animations:", e);
    }
    return { video: await readFile(out), measured };
  } finally {
    if (browser) await browser.close().catch(() => {});
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
