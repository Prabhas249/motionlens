import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Page } from "puppeteer-core";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { FFMPEG } from "./ffmpeg";
import { firstMotion, installRecorder, summarize, type RawCapture } from "./engine/capture";
import type { MeasuredMotion } from "./engine/types";
import { assertPublicUrl } from "./safe-url";

const pexecFile = promisify(execFile);

// Record a live web page into an mp4 with REAL frame timing (the whole product
// depends on timing fidelity, so frames are stamped with CDP timestamps and
// assembled through ffmpeg's concat demuxer with per-frame durations — not a
// naive constant-fps dump).
//
// The caller says which browser to run: lib/server-browser.ts on our server, the
// user's own Chrome in the npm package.
//
// While the page is filmed, a recorder inside it also reads the real durations,
// easings and delays (see engine/capture.ts).
export type Interaction = "load" | "scroll" | "hover" | "click";
export type BrowserChoice = {
  executablePath: string;
  args?: string[];
  /** Widest frame to film. A small server CPU keeps up with more frames when each one is smaller. */
  frameWidth?: number;
};
export type RecordOptions = {
  seconds: number;
  browser: BrowserChoice;
  interaction?: Interaction;
  selector?: string;
  mobile?: boolean;
  /** Let the page reach localhost and private networks. Only for a browser on the user's own machine. */
  allowPrivate?: boolean;
  /** Read the page's animations without encoding a film (`video` comes back empty). */
  measureOnly?: boolean;
};
/** `final`: the page as it looked when filming stopped. */
export type Recording = {
  video: Buffer;
  measured: MeasuredMotion[];
  final: Buffer | null;
  /** Animations the page set up but never played while filmed (usually waiting for a scroll). */
  waiting: number;
};

async function blockPrivateHosts(page: Page) {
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
}

/** Where filming failed, so the caller can say what went wrong in plain words. */
export type RecordStage = "launch" | "load" | "element" | "still" | "encode";
export class RecordError extends Error {
  constructor(
    readonly stage: RecordStage,
    cause: unknown,
    /** Counts only, safe to show: helps tell a still page from a recorder that saw nothing. */
    readonly detail?: string,
  ) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.name = "RecordError";
  }
}
const at = async <T>(stage: RecordStage, step: () => Promise<T>): Promise<T> => {
  try {
    return await step();
  } catch (e) {
    throw e instanceof RecordError ? e : new RecordError(stage, e);
  }
};

/**
 * Screencast timestamps are wall-clock seconds on desktop Chrome, but the Linux Chromium we run in
 * production can stamp frames on another clock (or not at all). Then every frame looks older than the
 * clip and the page seems not to move. The gaps between stamps are exact, so keep them, and move the
 * whole run onto the wall clock using when each frame arrived (a frame never arrives before it is drawn).
 */
export function toWallClock(frames: { ts: number; got: number }[]): void {
  if (!frames.length) return;
  if (frames.some((f) => !f.ts)) {
    for (const f of frames) f.ts = f.got;
    return;
  }
  const shift = Math.min(...frames.map((f) => f.got - f.ts));
  if (Math.abs(shift) > 2) for (const f of frames) f.ts += shift;
}

export async function recordUrl(url: string, opts: RecordOptions): Promise<Recording> {
  const { seconds, interaction = "load", selector, mobile = false, allowPrivate = false } = opts;
  const width = mobile ? 390 : 1440;
  const height = mobile ? 844 : 900;
  // deferred imports keep these heavy deps out of every other route's graph
  const puppeteer = await import("puppeteer-core");
  const dir = await mkdtemp(join(tmpdir(), "mlrec-"));
  let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;
  // Set before anything can throw, so the screenshot poller below always stops.
  let polling = false;
  try {
    const launch = () =>
      puppeteer.launch({
        executablePath: opts.browser.executablePath,
        args: [...(opts.browser.args ?? []), "--hide-scrollbars", "--mute-audio"],
        headless: true,
        defaultViewport: { width, height, isMobile: mobile, hasTouch: mobile },
      });
    // A cold start can fail to bring the browser up once (or a desktop Chrome can be mid-update);
    // the second try nearly always works, and a failed launch would cost the person their run.
    const opened = await at("launch", () => launch().catch(() => new Promise<void>((r) => setTimeout(r, 500)).then(launch)));
    browser = opened;
    const page = await opened.newPage();
    // The page (and anything it redirects to or embeds) may only reach public
    // http(s) hosts — never localhost, the metadata address or a private network.
    if (!allowPrivate) await blockPrivateHosts(page);
    // tsx/esbuild wrap named functions in a __name helper that doesn't exist in the page.
    await page.evaluateOnNewDocument("globalThis.__name = (f) => f");
    await page.evaluateOnNewDocument(installRecorder);

    // CDP screencast: frames arrive only when pixels change, each with a
    // monotonic timestamp — exactly what we need for true durations.
    const all: { data: string; ts: number; got: number }[] = [];
    const cdp = await page.createCDPSession();
    cdp.on("Page.screencastFrame", (ev: { data: string; metadata: { timestamp?: number }; sessionId: number }) => {
      all.push({ data: ev.data, ts: ev.metadata.timestamp || 0, got: Date.now() / 1000 });
      cdp.send("Page.screencastFrameAck", { sessionId: ev.sessionId }).catch(() => {});
    });
    const scale = Math.min(1, (opts.browser.frameWidth ?? width) / width);
    await cdp.send("Page.startScreencast", {
      format: "jpeg",
      quality: 72,
      maxWidth: Math.round(width * scale),
      maxHeight: Math.round(height * scale),
      everyNthFrame: 1,
    });
    // Some Linux Chromium builds (the one on our server among them) send only a frame or two from
    // the screencast. Until it proves it works, also take screenshots as fast as the browser allows;
    // the poller stops itself as soon as the screencast has sent a few frames.
    const polled: { data: string; ts: number; got: number }[] = [];
    const shots = { tried: 0, failed: 0, stalled: 0, ms: 0, error: "" };
    polling = true;
    const poller = (async () => {
      while (polling && all.length < 5 && cdp.connection()) {
        // A screenshot can stall while the page navigates; never let one hold up the recording.
        const began = Date.now();
        shots.tried++;
        const shot = await Promise.race([
          cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 72, optimizeForSpeed: true }).catch((e: Error) => {
            shots.failed++;
            shots.error ||= String(e?.message ?? e).slice(0, 80);
            return null;
          }),
          new Promise<"stalled">((r) => setTimeout(() => r("stalled"), 1500)),
        ]);
        if (shot === "stalled") shots.stalled++;
        else shots.ms += Date.now() - began;
        const now = Date.now() / 1000;
        if (shot && shot !== "stalled" && shot.data) polled.push({ data: shot.data, ts: now, got: now });
        else await new Promise((r) => setTimeout(r, 50));
      }
    })();
    // Filming starts before navigation, so the first frames of an entrance are never lost.
    await at("load", () => page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 }));

    let clipStart: number; // epoch ms
    if (interaction === "load") {
      clipStart = await page.evaluate(async () => {
        for (let i = 0; i < 100; i++) {
          const fcp = performance.getEntriesByName("first-contentful-paint")[0];
          if (fcp) return performance.timeOrigin + fcp.startTime - 50;
          // Chrome reports no first paint while everything on the page fades in from nothing.
          // The animation itself then marks the start (see firstMotion below).
          const cap = (window as unknown as { __motionlens?: () => RawCapture }).__motionlens?.();
          const seen = (cap?.animations?.length ?? 0) + (cap?.tracks?.length ?? 0);
          if (seen && i >= 10) break;
          await new Promise((r) => setTimeout(r, 50));
        }
        return Date.now();
      });
    } else {
      await new Promise((r) => setTimeout(r, 2500)); // let the entrance finish first
      const target = interaction === "scroll" ? null : await page.$(selector || "a, button");
      if (interaction !== "scroll" && !target) throw new RecordError("element", `Nothing on the page matches "${selector}".`);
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
    polling = false;
    await Promise.race([poller, new Promise((r) => setTimeout(r, 1600))]);
    await cdp.send("Page.stopScreencast").catch(() => {});
    let raw = await page
      .evaluate(() => (window as unknown as { __motionlens?: () => RawCapture }).__motionlens?.() ?? null)
      .catch(() => null);
    const final = await page
      .screenshot({ type: "jpeg", quality: 90 })
      .then((b) => Buffer.from(b), () => null);
    await opened.close();
    browser = null;

    // A busy page can report its first paint late; never start after the entrance has.
    // The page could have tampered with the recorder, so a bad reading only costs the measurements.
    try {
      const first = interaction === "load" && raw ? firstMotion(raw) : null;
      if (first !== null && first > clipStart - 10_000) clipStart = Math.min(clipStart, first - 50);
    } catch {
      raw = null;
    }

    // Keep the last frame painted before the clip starts: it is what was on screen at 0ms.
    toWallClock(all);
    // A working screencast is exact (a frame per paint); the screenshots are the stand-in.
    if (all.length < 5 && polled.length > all.length) all.splice(0, all.length, ...polled);
    const t0 = clipStart / 1000;
    const before = all.filter((f) => f.ts <= t0).pop();
    const frames = [...(before ? [{ ...before, ts: t0 }] : []), ...all.filter((f) => f.ts > t0)];
    const epoch = before || !frames.length ? clipStart : frames[0].ts * 1000;
    let measured: MeasuredMotion[] = [];
    try {
      if (raw) measured = summarize(raw, epoch, seconds * 1000);
    } catch (e) {
      console.warn("[record] couldn't read the page's animations:", e);
    }
    const waiting = raw?.waiting ?? 0;
    if (opts.measureOnly) return { video: Buffer.alloc(0), measured, final, waiting };
    if (frames.length < 5) {
      const ok = shots.tried - shots.failed - shots.stalled;
      const detail =
        `${all.length} painted, ${frames.length} kept, ${all.filter((f) => !f.ts).length} unstamped; ` +
        `screenshots ${polled.length} kept of ${shots.tried} (${shots.failed} failed, ${shots.stalled} stalled` +
        `${ok > 0 ? `, ~${Math.round(shots.ms / ok)}ms each` : ""}${shots.error ? `, "${shots.error}"` : ""})`;
      throw new RecordError("still", "The page produced almost no visual changes to record.", detail);
    }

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
    await at("encode", () =>
      pexecFile(FFMPEG, [
        "-y", "-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"),
        "-t", String(seconds),
        "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p",
        "-c:v", "libx264", "-crf", "23", "-preset", "veryfast",
        "-movflags", "+faststart", "-an", out,
      ]),
    );
    return { video: await readFile(out), measured, final, waiting };
  } finally {
    polling = false;
    if (browser) await browser.close().catch(() => {});
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
