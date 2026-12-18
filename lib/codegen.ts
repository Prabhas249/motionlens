// Motion Blueprint -> code. Draft, then a second pass that checks the draft against the blueprint.
import { createClient, type Keys } from "./engine/models";
import type { Part } from "./engine/providers/types";

export const FRAMEWORKS = {
  "Framer Motion":
    "Use Framer Motion (`motion/react`). Stagger via a parent `variants` with `staggerChildren`/`delayChildren` (or per-element `transition.delay`). Use the EXACT cubic-bezier array for easing. Combine opacity+translate+scale on one element into ONE animate/variant. For shared-element transitions use `layoutId`. For carousels/counters/loops use state + `useEffect`/`AnimatePresence`/`repeat:Infinity`. Include a reduced-motion path via `useReducedMotion()`: keep opacity, drop transform movement.",
  CSS:
    "Use plain CSS `@keyframes` + `animation` with `animation-delay` for stagger. `transform` for translate/scale/rotate, `opacity` for fades. One coherent keyframe set per element; group simultaneous property changes into the same keyframes. Loops via `animation-iteration-count:infinite`. Wrap movement in `@media (prefers-reduced-motion: reduce)` so the animation degrades to an opacity change.",
  GSAP:
    "Use a single `gsap.timeline()`. Concurrent tweens at the SAME position label (`'<'` or absolute time); sequential ones after. Exact durations/eases. Loops via `repeat:-1`. Build the timeline inside `gsap.matchMedia()` with a reduce branch that only fades.",
  Tailwind:
    "React + Tailwind. Use `motion/react` for richer motion; small inline `<style>` keyframes for simple cases. Keep classes minimal and readable. Use `useReducedMotion()` for the `motion/react` half.",
  "React Native":
    "One React Native component using `react-native-reanimated` (shared values, `useAnimatedStyle`, `withTiming` with `Easing.bezier(...)`, `withDelay`, `withSequence`, `withRepeat`) and `StyleSheet`. No DOM elements, CSS or web-only props; px values become density-independent units. Use `useReducedMotion()` from reanimated: keep opacity, drop transform movement.",
};
export type Framework = keyof typeof FRAMEWORKS;
export const isFramework = (v: unknown): v is Framework => typeof v === "string" && Object.hasOwn(FRAMEWORKS, v);

// The draft is already usable, so don't keep anyone waiting long for the review.
const REVIEW_BUDGET_MS = 75_000;

const stripFences = (s: string) =>
  s.replace(/^\s*```[a-z]*\n?/i, "").replace(/\n?```\s*$/i, "").trim();

// Pick the most informative frames (initial + final + evenly-spaced middles), capped,
// so the model SEES the real colors/layout without blowing up tokens.
export function keyFrames(frames: string[] | undefined, max = 4): string[] {
  if (!frames || frames.length === 0) return [];
  if (frames.length <= max) return frames;
  const idx = new Set<number>([0, frames.length - 1]);
  const step = (frames.length - 1) / (max - 1);
  for (let i = 1; i < max - 1; i++) idx.add(Math.round(i * step));
  return [...idx].sort((a, b) => a - b).map((i) => frames[i]);
}

function imagePart(dataUrl: string): Part[] {
  const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(dataUrl);
  return m ? [{ type: "image", mimeType: m[1], data: Buffer.from(m[2], "base64") }] : [];
}

export async function generateCode(input: {
  keys: Keys;
  blueprint: Record<string, unknown>;
  framework: Framework;
  frames?: string[];
  refine?: boolean;
  /** Cancels the model calls, e.g. when the browser stopped waiting. */
  signal?: AbortSignal;
}) {
  const { blueprint, framework } = input;
  const client = createClient(input.keys);
  const images = keyFrames(input.frames).flatMap(imagePart);
  const agentPrompt = typeof blueprint.agent_prompt === "string" ? blueprint.agent_prompt : "";
  const bpJson = JSON.stringify(blueprint);
  // The real storyboard frames are the visual source of truth (colors, layout, fonts).
  const frameNote = images.length
    ? `\n\nI've also attached ${images.length} real storyboard frames from the clip (in order, first → last). These are the VISUAL SOURCE OF TRUTH — reproduce the EXACT colors, sizes, fonts, spacing, radii, shadows, and on-screen layout you SEE in them. The blueprint gives timing / sequence / easing; the frames give the look. If a value ever conflicts, trust the FRAMES for appearance and the BLUEPRINT for motion.`
    : "";

  const ask = async (prompt: string, budgetMs?: number) =>
    stripFences(await client.askText([{ type: "text", text: prompt }, ...images], { budgetMs, signal: input.signal }));

  const draftCode = await ask(
    `You are MotionLens's code compiler. Turn a structured Motion Blueprint into a faithful, runnable ` +
    `${framework} recreation of a UI animation. Reproduce the MOTION, not just the static layout.\n\n` +
    `RULES — follow ALL:\n` +
    `1. Implement EVERY entry in "motion". No element the blueprint says moves may be static. The single most ` +
    `prominent motion (often a hero element that scales/moves/transforms) is the CENTERPIECE — never omit it.\n` +
    `2. SYNCHRONIZE: motions sharing a "concurrent_with" anchor or the same timeline moment MUST start together. ` +
    `Only sequence what the timeline shows as sequential.\n` +
    `3. BUILD THE PATTERN, not a one-off tween. Each motion's "purpose" names the UI component: a "rotating ` +
    `carousel" = an auto-advancing index that slide-fades each step on a loop; a "counter" = an animated number; ` +
    `an "infinite loop / ambient" = a seamless repeating animation; a "shared-element transition" = the SAME ` +
    `element morphing between states (layoutId). Implement it as that component.\n` +
    `4. Preserve EXACT values: from→to, durations, delays, stagger, easing — and exact colors/sizes/fonts/radii ` +
    `from the frames and "elements"/"spatial". Don't round or invent values that contradict them; if one is missing, ` +
    `pick a tasteful default and mark it with a brief inline comment.\n` +
    `4b. TIMING: "start_ms" and "duration_ms" are milliseconds on one shared clock, so delay = start_ms. "bezier" is [x1,y1,x2,y2]. ` +
    `Rows in "measured" (if any) were read from the real page: where one covers the same element, use its values over the estimate.\n` +
    `5. Combine multi-property changes on one element into ONE animation (opacity+translate+scale together).\n` +
    `6. COMPLETE + runnable: every element from "elements", laid out to match the frames + "spatial"/"anchor", full timeline.\n` +
    `7. ACCESSIBLE BY DEFAULT: include a real \`prefers-reduced-motion: reduce\` branch (the namespace below says which). It keeps the content visible and readable — opacity/colour may change, transform and filter movement may not.\n` + `8. ${FRAMEWORKS[framework]}\n\n` +
    `Output ONLY the code — no prose, no markdown fences.\n\n` +
    `MOTION BLUEPRINT (JSON — source of truth for motion):\n${bpJson}` +
    (agentPrompt ? `\n\nBlueprint's agent_prompt (guidance; JSON wins on specifics):\n${agentPrompt}` : "") +
    frameNote,
  );
  if (input.refine === false) return { code: draftCode, usage: client.usage };

  try {
    const code = await ask(
    `You are MotionLens's code reviewer. Below is a Motion Blueprint and a FIRST-DRAFT ${framework} recreation, ` +
    `plus the real storyboard frames. Audit the draft against BOTH and output a CORRECTED, complete, runnable version. Find and FIX:\n` +
    `1. COVERAGE — every motion[] entry implemented; NO animated element left static; the hero/primary motion present & prominent.\n` +
    `2. SYNC — motions sharing concurrent_with / the same timeline moment start TOGETHER, not sequenced.\n` +
    `3. EXACT VALUES — from→to, durations, delays, stagger, easing match the blueprint exactly (start_ms is the delay; "measured" rows win over estimates); no contradicting guesses.\n` +
    `4. PATTERN — each motion's "purpose" is built as the right COMPONENT (rotating carousel = auto-advancing; counter = animated number; infinite/ambient = seamless repeat; shared-element = morph/layoutId), NOT a flat tween.\n` +
    `5. FIDELITY — colors, sizes, fonts, spacing, radii, shadows, and layout MATCH WHAT YOU SEE IN THE FRAMES, not generic placeholders.\n` +
    `6. RUNNABLE — complete, self-contained, correct imports, no TODOs/placeholders.\n` + `7. ACCESSIBILITY — a real reduced-motion branch is present, and nothing is left invisible or unpositioned when it runs.\n` +
    `Apply every fix. If the draft is already correct on a point, keep it. Output ONLY the corrected code — no prose, no markdown fences.\n\n` +
    `MOTION BLUEPRINT (JSON):\n${bpJson}\n\nFIRST-DRAFT ${framework} CODE TO AUDIT & FIX:\n${draftCode}` +
    frameNote,
      REVIEW_BUDGET_MS,
    );
    return { code, usage: client.usage };
  } catch (e) {
    console.error("[codegen] review pass failed, returning the draft:", e);
    return { code: draftCode, usage: client.usage };
  }
}
