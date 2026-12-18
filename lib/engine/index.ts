// The analysis pipeline, free of HTTP, auth and billing so the API route, the
// benchmark and a self-hosted caller all run exactly the same code.
import { randomUUID } from "node:crypto";
import { readFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient, FAST_MODELS, type Keys, type Usage } from "./models";
import { applyMechanic, grabMechanicStills, pickMechanicCandidates, windowFor } from "./mechanic";
import { describeMeasured } from "./measured";
import { MECHANIC_PROMPT, PROMPT, STORYBOARD_PLAN_PROMPT, VERIFY_FINALIZE_PROMPT } from "./prompts";
import type { Effort, Part } from "./providers/types";
import { BLUEPRINT_SCHEMA, LOCALIZE_SCHEMA, MECHANIC_SCHEMA, PLAN_SCHEMA } from "./schemas";
import { buildStoryboard, type Frame, type PlanFrame } from "./storyboard";
import type { Blueprint, MeasuredMotion, Motion } from "./types";
import { denseFrames, detectRepeats, getDuration, grabFile, motionEnergy, pickKeyframeTimes, type RepeatResult } from "./video";

export type { Blueprint, MeasuredMotion, Motion } from "./types";
export type { Frame } from "./storyboard";
export { getDuration } from "./video";
export { keysFromEnv, type Keys } from "./models";

export type Mode = "annotated" | "precision";

const EXT_MIME: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  m4v: "video/x-m4v",
};

export type AnalyzeInput = {
  keys: Keys;
  videoPath: string;
  mode: Mode;
  focus?: string;
  screenshot?: { mimeType: string; data: Buffer };
  measured?: MeasuredMotion[];
  /** Models to try, in order. Defaults to MOTIONLENS_MODELS. */
  models?: string[];
};

export type AnalyzeResult = {
  blueprint: Blueprint;
  usage: Usage;
  /** Slower second half. Never throws: no storyboard is a degraded result, not a failed run. */
  storyboard: () => Promise<Frame[]>;
};

const image = (data: Buffer, mimeType = "image/jpeg"): Part => ({ type: "image", mimeType, data });
const text = (t: string): Part => ({ type: "text", text: t });
/** Small asks answer in a few seconds; one still silent after this has usually hung, so the next model starts too. */
const QUICK_HEDGE_MS = 10_000;

const focusBlock = (focus: string) => `

FOCUS MODE — the user asked to focus on: "${focus}".
Interpret their intent: the focus may be a specific ELEMENT (a button, the cursor, a card) OR a specific
INTERACTION / MOMENT (e.g. "when clicked", "on hover", "the entrance"). Make THAT the PRIMARY subject and
explain it in DETAIL — mechanics, timing, easing, counts, colors, sizes. Do NOT assume bursts, particles,
ripples or glows are decorative: if the focus IS that effect, it is the main subject. Treat only
genuinely-unrelated parts as secondary. Every field must center on the focus.`;

const SCREENSHOT_BLOCK = `

FINAL-FRAME SCREENSHOT PROVIDED — the last image is a sharp still of the FINAL settled state. The VIDEO is the
source of truth for MOTION. The SCREENSHOT is the source of truth for end-state APPEARANCE: true hex colors,
sizes in px, fonts, radii, spacing, layout. When they disagree on appearance, trust the screenshot, and bake its
values into "elements", "spatial", the from->to endpoints and "agent_prompt".`;

export async function analyze(input: AnalyzeInput): Promise<AnalyzeResult> {
  const { videoPath, mode, measured = [] } = input;
  const client = createClient(input.keys, input.models);
  const ext = (videoPath.match(/\.([a-zA-Z0-9]+)$/)?.[1] || "mp4").toLowerCase();
  const runId = randomUUID();
  const steps = client.usage.steps;
  const timed = async <T>(step: string, work: () => Promise<T>): Promise<T> => {
    const began = Date.now();
    try {
      return await work();
    } finally {
      steps[step] = (steps[step] ?? 0) + Date.now() - began;
    }
  };

  const [bytes, duration, energy] = await timed("probe", () =>
    Promise.all([readFile(videoPath), getDuration(videoPath), motionEnergy(videoPath)]),
  );
  const repeats: RepeatResult = energy ? detectRepeats(energy.samples, energy.spans) : { hint: null };

  const stills = await timed("stills", () =>
    grabStills(videoPath, pickKeyframeTimes(energy, duration, mode === "precision" ? 8 : 6), runId),
  );
  let frames: ReturnType<typeof denseFrames> | undefined;
  const media: Part[] = [
    {
      type: "video",
      path: videoPath,
      bytes,
      mimeType: EXT_MIME[ext] || "video/mp4",
      fps: mode === "precision" ? 12 : 8,
      frames: () => (frames ??= denseFrames(videoPath, energy?.spans ?? [], duration)),
    },
    // Each still is labelled with its own timestamp, so order never has to be inferred.
    ...stills.flatMap((s) => [text(`Sharp still at ${Math.round(s.t * 1000)}ms:`), image(s.data)]),
    ...(input.screenshot ? [text("Final-frame screenshot:"), image(input.screenshot.data, input.screenshot.mimeType)] : []),
  ];

  const energyBlock = energy
    ? `\n\nMOTION-ENERGY HINT — measured from the pixels; a guide for WHEN motion happens, not what. BURST = a discrete event; STEADY = sustained motion, usually one loop (never per-cycle); SETTLE = held. If it conflicts with what you SEE, trust your eyes.\n${energy.text}` +
      (repeats.hint ? `\n\nREPEAT/REVERSE (measured from the pixels): ${repeats.hint}` : "")
    : "";
  const context =
    (input.focus ? focusBlock(input.focus) : "") +
    (input.screenshot ? SCREENSHOT_BLOCK : "") +
    (stills.length
      ? `\n\nSHARP STILLS PROVIDED — ${stills.length} full-resolution frames, each labelled with its time. Use them for appearance: small or low-contrast elements, intermediate states, exact colors and positions. The video stays the source of truth for order and timing.`
      : "") +
    describeMeasured(measured) +
    `\n\nThe clip is ${Math.round(duration * 1000)}ms long.` +
    energyBlock;

  const ask = <T>(prompt: string, schema: object, opts: { noMedia?: boolean; effort?: Effort } = {}) =>
    client.askJson<T>([...(opts.noMedia ? [] : media), text(prompt)], {
      schema,
      effort: opts.effort,
      ...(opts.noMedia ? { hedgeMs: QUICK_HEDGE_MS } : {}),
    });

  let blueprint = await timed("blueprint", () => ask<Blueprint>(PROMPT + context, BLUEPRINT_SCHEMA));
  if (mode === "precision") {
    blueprint = await timed("verify", () =>
      ask<Blueprint>(
        `${VERIFY_FINALIZE_PROMPT}${context}\n\nDraft Blueprint to verify & correct:\n${JSON.stringify(blueprint)}`,
        BLUEPRINT_SCHEMA,
      ),
    );
    const motion = blueprint.motion;
    if (energy && Array.isArray(motion)) await timed("mechanics", () => checkMechanics(motion, duration));
  }
  if (measured.length) blueprint.measured = measured;

  // START / MID / END stills of each ambiguous motion, asked one focused question.
  async function checkMechanics(motion: Motion[], dur: number) {
    const drops: number[] = [];
    await Promise.all(
      pickMechanicCandidates(motion, energy!.spans, dur).map(async (i) => {
        const w = windowFor(motion[i], energy!.spans, dur);
        if (!w) return;
        const files = (await grabMechanicStills(videoPath, w, runId, i)).filter((f): f is string => !!f);
        try {
          if (files.length < 3) return;
          const m = motion[i];
          const parts = (await Promise.all(files.map((f) => readFile(f)))).map((b) => image(b));
          const prompt = MECHANIC_PROMPT.replace("{element}", m.element || "?")
            .replace("{change}", m.change || "?")
            .replace("{class}", m.motion_class || "?")
            .replace("{from}", m.from || "?")
            .replace("{to}", m.to || "?");
          const verdict = await client.askJson([...parts, text(prompt)], {
            schema: MECHANIC_SCHEMA,
            effort: "low",
            maxOutputTokens: 4096,
            timeoutMs: 30_000,
            hedgeMs: QUICK_HEDGE_MS,
          });
          if (applyMechanic(m, verdict) === "drop") drops.push(i);
        } catch (e) {
          console.error("[engine] mechanic check failed:", e);
        } finally {
          await Promise.all(files.map((f) => unlink(f).catch(() => {})));
        }
      }),
    );
    for (const i of drops.sort((a, b) => b - a)) motion.splice(i, 1);
  }

  // All of a panel's callouts in one request.
  async function localize(path: string, labels: string[]): Promise<(number[] | null)[]> {
    const none = labels.map(() => null);
    if (!labels.length) return none;
    try {
      const { boxes = [] } = await client.askJson<{ boxes?: { index?: number; box_2d?: number[] }[] }>(
        [
          image(await readFile(path)),
          text(`In this UI screenshot, find the element each caption is about. Box the SMALLEST unit that matches the caption and visibly moves: an icon with its text is one unit, as is a button with its label or a small card. Never box the whole content area, list or screen unless the caption is explicitly about a full-width bar or the entire layout. Keep every box TIGHT. box_2d = [ymin,xmin,ymax,xmax] as integers 0-1000, normalized to the image's height and width. Leave out a caption whose element isn't visible.
${labels.map((l, i) => `${i}: ${l}`).join("\n")}`),
        ],
        { models: FAST_MODELS, schema: LOCALIZE_SCHEMA, effort: "low", maxOutputTokens: 4096, timeoutMs: 30_000, hedgeMs: QUICK_HEDGE_MS },
      );
      return labels.map((_, i) => {
        const box = boxes.find((b) => b.index === i)?.box_2d;
        return box?.length === 4 && box.every((n) => n >= 0 && n <= 1000) ? box : null;
      });
    } catch (e) {
      console.error("[engine] localize failed:", e);
      return none;
    }
  }

  async function storyboard(): Promise<Frame[]> {
    let plan: PlanFrame[] = [];
    try {
      const groups = new Map<string, string[]>();
      for (const m of blueprint.motion ?? []) {
        const key = m.concurrent_with?.trim();
        if (!key || key === "none") continue;
        groups.set(key, [...(groups.get(key) ?? []), `${m.element || "?"} (${m.layer || m.change || "move"})`]);
      }
      const together = [...groups.values()].filter((g) => g.length > 1);
      const prompt = `${STORYBOARD_PLAN_PROMPT}${input.focus ? focusBlock(input.focus) : ""}${energyBlock}

The clip is ${duration.toFixed(2)}s long. DETECTED MOTIONS — the SOURCE OF TRUTH for which panels exist (start_ms is on the clip's clock):
${JSON.stringify({ timeline: blueprint.timeline, motion: blueprint.motion })}
${together.length ? `\nSIMULTANEOUS LAYERS — one panel each, with a SEPARATE callout per layer:\n${together.map((g) => `• ${g.join(" + ")}`).join("\n")}\n` : ""}
Build ONE panel per distinct event, in order, including low-energy but real ones, ending on the final resting state. Never two panels on one event.`;
      plan = (await timed("plan", () => ask<{ frames?: PlanFrame[] }>(prompt, PLAN_SCHEMA, { noMedia: true, effort: "low" }))).frames ?? [];
    } catch (e) {
      console.error("[engine] storyboard plan failed:", e);
    }
    try {
      return await timed("storyboard", () => buildStoryboard(videoPath, { plan, timeline: blueprint.timeline, localize: (p, l) => timed("localize", () => localize(p, l)), rep: repeats }));
    } catch (e) {
      console.error("[engine] storyboard failed:", e);
      return [];
    }
  }

  return { blueprint, usage: client.usage, storyboard };
}

async function grabStills(videoPath: string, times: number[], runId: string) {
  const out = await Promise.all(
    times.map(async (t, i) => {
      const file = await grabFile(videoPath, t, join(tmpdir(), `ml-kf-${runId}-${i}.jpg`));
      if (!file) return null;
      // A still that can't be read is dropped: losing one must not kill a paid run.
      const data = await readFile(file).catch(() => null);
      await unlink(file).catch(() => {});
      return data ? { t, data } : null;
    }),
  );
  return out.filter((s) => s !== null);
}
