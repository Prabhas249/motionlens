#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { toMarkdown } from "../../lib/blueprint-export";
import { compareMotion, comparisonMarkdown } from "../../lib/compare";
import { FRAMEWORKS, type Framework } from "../../lib/codegen";
import { recordUrl, type Interaction } from "../../lib/record-url";
import { version } from "../package.json";
import { findBrowser } from "./browser.js";
import { pickEngine, type Clip } from "./engine.js";

type Content = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };
type Result = { content: Content[]; isError?: boolean };

const extensionOf = (framework: Framework, code: string) =>
  code.startsWith("<") ? "html" : framework === "CSS" ? "css" : framework === "GSAP" ? "js" : "tsx";

// Analyze, write the full result to files so nothing is truncated, and return the spec.
async function run(clip: Clip, framework: Framework | "none", saveDir?: string): Promise<Result> {
  const engine = pickEngine();
  const { blueprint, frames } = await engine.analyze(clip);

  // The analysis is the expensive part, so a failed code step must not lose it.
  let code = "";
  let codeError = "";
  if (framework !== "none") {
    try {
      code = await engine.code(blueprint, framework, frames);
    } catch (e) {
      codeError = (e as Error).message;
    }
  }

  const dir = saveDir || join(process.cwd(), "motionlens-output");
  await mkdir(dir, { recursive: true });
  const spec = toMarkdown(blueprint, frames);
  const saved: [string, string, string][] = [
    ["Spec", "BLUEPRINT.md", spec],
    ["Blueprint JSON", "blueprint.json", JSON.stringify(blueprint, null, 2)],
  ];
  if (code && framework !== "none") saved.unshift([`${framework} code`, `MotionLensAnimation.${extensionOf(framework, code)}`, code]);
  for (const [, file, body] of saved) await writeFile(join(dir, file), body);

  const text = [spec, "## Saved files", saved.map(([what, file]) => `- ${what}: ${join(dir, file)}`).join("\n")];
  if (codeError) text.push(`Code generation failed (${codeError}). The spec above is complete, so write the code from it.`);

  const content: Content[] = [{ type: "text", text: text.join("\n\n") }];
  for (const [i, f] of frames.entries()) {
    const image = /^data:(image\/[\w.+-]+);base64,(.+)$/s.exec(f.img);
    if (!image) continue;
    content.push({ type: "text", text: `Frame ${i + 1}${f.t === undefined ? "" : ` at ${f.t.toFixed(2)}s`}${f.label ? `: ${f.label}` : ""}` });
    content.push({ type: "image", data: image[2], mimeType: image[1] });
  }
  return { content };
}

const attempt = (tool: string, work: () => Promise<Result>): Promise<Result> =>
  work().catch((e: Error) => ({ isError: true, content: [{ type: "text", text: `MotionLens ${tool} failed: ${e.message}` }] }));

const shared = {
  mode: z
    .enum(["standard", "precision"])
    .optional()
    .describe("standard (default): clips up to 30s. precision: up to 10s, slower and more thorough; use it when the user asks for the most accurate result."),
  framework: z
    .enum([...(Object.keys(FRAMEWORKS) as [Framework, ...Framework[]]), "none"])
    .optional()
    .describe("Framework for the generated code (default Framer Motion). Use 'none' for the spec alone, which is faster, when you will write the code yourself."),
  include_storyboard: z.boolean().optional().describe("Also return storyboard images (default true). False is faster."),
  save_dir: z.string().optional().describe("Folder for the spec, JSON and code (default ./motionlens-output)."),
};

const page = {
  url: z.string().url().describe("The page, e.g. https://linear.app or http://localhost:3000."),
  interaction: z
    .enum(["load", "scroll", "hover", "click"])
    .optional()
    .describe("What to film: load (default) = entrance and auto-playing motion, scroll = scroll-triggered reveals, hover or click = the element in `selector`."),
  selector: z.string().max(300).optional().describe("CSS selector of the element to hover or click."),
  seconds: z.number().min(3).max(30).optional().describe("How long to film (default 5 for measure_url and 10 for analyze_url, which allows at most 10 in precision mode)."),
  viewport: z.enum(["desktop", "mobile"]).optional().describe("desktop 1440×900 (default) or mobile 390×844."),
};
type PageArgs = {
  url: string;
  interaction?: Interaction;
  selector?: string;
  seconds?: number;
  viewport?: "desktop" | "mobile";
};

async function film({ url, interaction, selector, seconds = 10, viewport }: PageArgs, maxSeconds: number, measureOnly = false) {
  if (!/^https?:$/.test(new URL(url).protocol)) throw new Error("only http and https pages are supported.");
  return recordUrl(url, {
    browser: await findBrowser(),
    seconds: Math.min(seconds, maxSeconds),
    interaction,
    selector,
    mobile: viewport === "mobile",
    allowPrivate: true,
    measureOnly,
  });
}

const server = new McpServer({ name: "motionlens", version });

server.tool(
  "analyze_video",
  "Turn a screen recording on disk (mp4, mov, webm) into a Motion Blueprint: what moves, when, for how long and with which easing, plus storyboard images and code. Use it to understand or recreate an animation. Timings from a video are estimates; for a page you can open, analyze_url reads them exactly.",
  {
    path: z.string().describe("Absolute path to the video."),
    focus: z.string().max(500).optional().describe("What to concentrate on, e.g. 'only the card hover'."),
    ...shared,
  },
  ({ path, focus, mode, framework, include_storyboard, save_dir }) =>
    attempt("analyze_video", async () => {
      pickEngine(); // a missing key should say so before anything else runs
      return run(
        { clip: await readFile(path), name: basename(path), mode: mode ?? "standard", storyboard: include_storyboard ?? true, focus },
        framework ?? "Framer Motion",
        save_dir,
      );
    }),
);

server.tool(
  "analyze_url",
  "Open a page in a headless browser on this machine, film its animation and read the real durations, easings, delays and staggers from the running page. Works with localhost, so it can check an animation you just built. Rows under 'Read from the live page' come from the page itself, so prefer them over estimates (an easing marked ≈ is the closest fit). Canvas, WebGL and video are estimated from the film.",
  {
    ...page,
    focus: z.string().max(500).optional().describe("What to concentrate on, e.g. 'only the hero cards'."),
    ...shared,
  },
  ({ focus, mode = "standard", framework, include_storyboard, save_dir, ...target }) =>
    attempt("analyze_url", async () => {
      pickEngine();
      const { video, measured, final } = await film(target, mode === "precision" ? 10 : 30);
      return run(
        { clip: video, name: "recording.mp4", mode, storyboard: include_storyboard ?? true, focus, screenshot: final, measured },
        framework ?? "Framer Motion",
        save_dir,
      );
    }),
);

server.tool(
  "measure_url",
  "Read the exact animation values from a page in a few seconds: duration, easing, start time, stagger, from and to for each animated element. No AI model, no API key, nothing leaves this machine. Works with localhost, so use it to check an animation you just built or to copy the timing of a page you can open. Covers CSS animations and transitions, the Web Animations API, and libraries that write inline styles such as GSAP. It can't see canvas, WebGL or video; use analyze_url for those.",
  page,
  (target) =>
    attempt("measure_url", async () => {
      const { measured, final, waiting } = await film({ ...target, seconds: target.seconds ?? 5 }, 30, true);
      const text = measured.length
        ? `${toMarkdown({ summary: `Motion on ${target.url}`, measured })}\nTimes count from ${
            (target.interaction ?? "load") === "load" ? "the first paint" : "300ms before the interaction"
          }. An easing marked ≈ is the closest fit to values set by a script; the rest are exact.`
        : "No DOM animation ran while filming. Try another `interaction` or a longer `seconds`. If the motion is canvas, WebGL or video, use analyze_url.";
      const more =
        waiting && (target.interaction ?? "load") !== "scroll"
          ? `\n\n${waiting} more animation${waiting === 1 ? " is" : "s are"} set up but never played: usually they wait to be scrolled into view. Run again with interaction "scroll" to read ${waiting === 1 ? "it" : "them"}.`
          : "";
      const content: Content[] = [{ type: "text", text: text + more }];
      if (final) content.push({ type: "image", data: final.toString("base64"), mimeType: "image/jpeg" });
      return { content };
    }),
);

server.tool(
  "compare_urls",
  "Check that an animation you built matches a reference: films both pages the same way, reads the exact motion on each, and lists every difference in start time, duration, easing, stagger, repeats and from → to values, plus motion missing from yours or only on yours. No AI model and no API key. Use it after recreating an animation, e.g. reference https://linear.app and yours http://localhost:3000, then fix what it lists and run it again.",
  {
    reference: z.string().url().describe("The page to match, e.g. https://linear.app."),
    yours: z.string().url().describe("Your page, e.g. http://localhost:3000."),
    interaction: page.interaction,
    selector: z.string().max(300).optional().describe("CSS selector to hover or click on the reference page."),
    your_selector: z.string().max(300).optional().describe("The same element on your page, if its selector differs."),
    seconds: page.seconds,
    viewport: page.viewport,
  },
  ({ reference, yours, selector, your_selector, seconds = 5, ...shared }) =>
    attempt("compare_urls", async () => {
      // One after the other: two pages filmed at once compete for the CPU and skew each other's timing.
      const theirs = await film({ ...shared, url: reference, selector, seconds }, 30, true);
      const mine = await film({ ...shared, url: yours, selector: your_selector ?? selector, seconds }, 30, true);
      if (!theirs.measured.length) {
        return { content: [{ type: "text", text: "No DOM animation ran on the reference page while filming. Try another `interaction` or a longer `seconds`; canvas, WebGL and video can't be measured." }] };
      }
      const text = `${comparisonMarkdown(compareMotion(theirs.measured, mine.measured))}\n\nMotions are paired by property and order, because the pages use different selectors. Times count from each page's first paint${
        (shared.interaction ?? "load") === "load" ? "" : " (300ms before the interaction)"
      }. Small gaps a viewer can't see are treated as a match.`;
      const content: Content[] = [{ type: "text", text }];
      for (const [label, shot] of [["Reference, final frame:", theirs.final], ["Yours, final frame:", mine.final]] as const) {
        if (!shot) continue;
        content.push({ type: "text", text: label }, { type: "image", data: shot.toString("base64"), mimeType: "image/jpeg" });
      }
      return { content };
    }),
);

await server.connect(new StdioServerTransport());
