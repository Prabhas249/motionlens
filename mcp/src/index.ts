#!/usr/bin/env node
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const API = (process.env.MOTIONLENS_API_URL || "https://motionlens.dev").replace(/\/$/, "");

// Programmatic callers have no session cookie, so every request carries a scoped
// API key instead. Create one at https://motionlens.dev/settings (MCP section).
const KEY = process.env.MOTIONLENS_API_KEY || "";

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  if (!KEY) {
    throw new Error(
      "MOTIONLENS_API_KEY is not set. Create a key at https://motionlens.dev/settings " +
        'and add it to your MCP client config: "env": { "MOTIONLENS_API_KEY": "mlk_..." }',
    );
  }
  return { ...extra, Authorization: `Bearer ${KEY}` };
}

type Blueprint = {
  summary?: string;
  story?: string;
  beats?: string[];
  motion?: Array<Record<string, unknown>>;
  feel?: string[];
  blind_spots?: string[];
  agent_prompt?: string;
  confidence?: string;
};

const stripFences = (s: string) =>
  s.replace(/^```[a-z]*\n?/i, "").replace(/\n?```\s*$/i, "").trim();

// Derive a proper video MIME type from the file name so the upload isn't tagged
// application/octet-stream (which Gemini rejects).
const EXT_MIME: Record<string, string> = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", m4v: "video/x-m4v" };
const mimeFor = (name: string) =>
  EXT_MIME[name.match(/\.([a-zA-Z0-9]+)$/)?.[1]?.toLowerCase() ?? ""] ?? "video/mp4";

type Frame = { img?: string; label?: string; annotations?: Array<{ label?: string }> };

// POST to /api/analyze and read the NDJSON stream. Always grab the blueprint; if `includeStoryboard`,
// also wait for the frames line (storyboard keyframes), otherwise abort early for speed.
async function getAnalysis(
  buf: Buffer,
  name: string,
  mode: string,
  includeStoryboard: boolean,
  screenshot?: Buffer | null,
): Promise<{ blueprint: Blueprint; frames: Frame[] }> {
  // Resolve the key before the request so a missing key reports itself instead of
  // being re-wrapped as "couldn't reach the engine".
  const headers = authHeaders();

  // The engine never accepts raw bytes in the analyze call — Vercel caps function
  // bodies at 4.5MB, so clips go straight to R2 through a presigned PUT and the
  // analyze call only carries the object key.
  let clipKey: string;
  try {
    const presign = await fetch(`${API}/api/clip-upload-url`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!presign.ok) {
      throw new Error(`upload-url failed (${presign.status}): ${await presign.text().catch(() => "")}`);
    }
    const { url, key } = (await presign.json()) as { url?: string; key?: string };
    if (!url || !key) throw new Error("the engine returned no upload URL");
    clipKey = key;
    const put = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": mimeFor(name) },
      body: new Uint8Array(buf),
    });
    if (!put.ok) throw new Error(`clip upload failed (${put.status})`);
  } catch (e) {
    throw new Error(`Couldn't upload the clip to ${API}: ${(e as Error).message}`);
  }

  const form = new FormData();
  form.append("clipKey", clipKey);
  form.append("mode", mode);
  // Final-frame screenshot companion → exact colors/sizes/positions (fixes video's literal-accuracy gap).
  if (screenshot) {
    form.append("screenshot", new Blob([new Uint8Array(screenshot)], { type: "image/png" }), "final.png");
  }

  const ac = new AbortController();
  let res: Response;
  try {
    res = await fetch(`${API}/api/analyze`, { method: "POST", headers, body: form, signal: ac.signal });
  } catch (e) {
    throw new Error(
      `Couldn't reach the MotionLens engine at ${API}. Make sure it's running, or set MOTIONLENS_API_URL to your deployed URL. [${(e as Error).message}]`,
    );
  }
  if (!res.ok || !res.body) {
    throw new Error(`analyze failed (${res.status}): ${await res.text().catch(() => "")}`);
  }

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let acc = "";
  let blueprint: Blueprint | null = null;
  let frames: Frame[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      acc += dec.decode(value, { stream: true });
      const lines = acc.split("\n");
      for (let i = 0; i < lines.length - 1; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        try {
          const msg = JSON.parse(line);
          if (msg.type === "blueprint" && msg.blueprint) {
            blueprint = msg.blueprint as Blueprint;
            if (!includeStoryboard) {
              ac.abort();
              return { blueprint, frames: [] };
            }
          } else if (msg.type === "frames") {
            frames = Array.isArray(msg.frames) ? msg.frames : [];
            ac.abort();
            if (blueprint) return { blueprint, frames };
          }
        } catch {
          /* partial / non-JSON line, keep buffering */
        }
      }
      acc = lines[lines.length - 1];
    }
  } catch (e) {
    if ((e as { name?: string }).name !== "AbortError") throw e;
  }
  if (blueprint) return { blueprint, frames };
  throw new Error("no blueprint in response");
}

async function getCode(blueprint: Blueprint, framework: string): Promise<string> {
  const res = await fetch(`${API}/api/generate-code`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ blueprint, framework }),
  });
  if (!res.ok) return "";
  return stripFences(await res.text());
}

function formatSpec(bp: Blueprint): string {
  const motion = (bp.motion ?? [])
    .map((m) => {
      const o = m as Record<string, string>;
      const purpose = o.purpose ? ` — ${o.purpose}` : "";
      const fromto = o.from || o.to ? ` (${o.from ?? ""}${o.from && o.to ? " → " : ""}${o.to ?? ""})` : "";
      return `- ${o.element ?? "element"}: ${o.change ?? "move"}${fromto}${purpose}`;
    })
    .join("\n");

  return [
    `# MotionLens Blueprint`,
    bp.confidence ? `_Confidence: ${bp.confidence}_` : "",
    ``,
    `## Summary`,
    bp.summary ?? "",
    bp.story ? `\n${bp.story}` : "",
    bp.beats?.length ? `\n## Animation flow\n${bp.beats.map((b, i) => `${i + 1}. ${b}`).join("\n")}` : "",
    motion ? `\n## Motion\n${motion}` : "",
    bp.feel?.length ? `\n## Feel\n${bp.feel.join(", ")}` : "",
    bp.blind_spots?.length ? `\n## Blind spots\n${bp.blind_spots.map((b) => `- ${b}`).join("\n")}` : "",
    bp.agent_prompt ? `\n## Implementation spec (authoritative)\n${bp.agent_prompt}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

type ToolContent = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };

// Launch headless Chromium — if the browser binary isn't installed yet (first run on a new machine),
// install it once automatically, then retry. So users never have to run `playwright install` by hand.
async function launchBrowser() {
  const { chromium } = await import("playwright");
  try {
    return await chromium.launch({ headless: true });
  } catch (e) {
    const msg = (e as Error).message || "";
    if (!/executable doesn't exist|Looks like Playwright|playwright install|Download the browser/i.test(msg)) throw e;
    await new Promise<void>((resolve, reject) => {
      const p = spawn("npx", ["--yes", "playwright", "install", "chromium"], { stdio: "ignore" });
      p.on("exit", (code) =>
        code === 0 ? resolve() : reject(new Error("Couldn't auto-install Chromium — run: npx playwright install chromium")),
      );
      p.on("error", reject);
    });
    return await chromium.launch({ headless: true });
  }
}

// Record a live URL locally → returns the .webm bytes AND a sharp final-frame screenshot
// (the screenshot gives the engine exact colors/sizes/final positions; the video gives motion).
async function recordUrl(
  url: string,
  interaction: "load" | "scroll",
  seconds: number,
  viewport: { width: number; height: number },
): Promise<{ video: Buffer; screenshot: Buffer | null }> {
  const dir = await mkdtemp(join(tmpdir(), "ml-rec-"));
  const browser = await launchBrowser();
  try {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 2,
      recordVideo: { dir, size: viewport },
    });
    const page = await context.newPage();
    // domcontentloaded (not "load") so the recording window starts as the animation BEGINS,
    // instead of blocking on slow sub-resources until the on-load animation has already settled.
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    if (interaction === "scroll") {
      await page.evaluate(async (ms: number) => {
        await new Promise<void>((resolve) => {
          const start = performance.now();
          const max = Math.max(0, document.body.scrollHeight - window.innerHeight);
          const tick = () => {
            const t = Math.min(1, (performance.now() - start) / ms);
            window.scrollTo(0, max * t);
            if (t < 1) requestAnimationFrame(tick);
            else resolve();
          };
          tick();
        });
      }, seconds * 1000);
    } else {
      await page.waitForTimeout(seconds * 1000);
    }
    // Sharp screenshot of the SETTLED final state (exact colors/sizes/positions).
    let screenshot: Buffer | null = null;
    try {
      screenshot = await page.screenshot({ type: "png" });
    } catch {
      /* screenshot is best-effort */
    }
    const video = page.video();
    await context.close(); // finalizes the recording
    const vpath = video ? await video.path() : null;
    if (!vpath) throw new Error("recording produced no video");
    return { video: await readFile(vpath), screenshot };
  } finally {
    await browser.close();
    // Delete the temp recording — nothing should linger on the user's disk.
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

// Shared: analyze a video buffer → write code/blueprint files → build the tool result.
async function runAnalysis(
  buf: Buffer,
  name: string,
  mode: string,
  fw: string,
  wantStoryboard: boolean,
  saveDir: string | undefined,
  screenshot?: Buffer | null,
): Promise<{ content: ToolContent[] }> {
  const { blueprint, frames } = await getAnalysis(buf, name, mode, wantStoryboard, screenshot);
  const code = await getCode(blueprint, fw);

  const dir = saveDir || join(process.cwd(), "motionlens-output");
  await mkdir(dir, { recursive: true });
  const ext = fw === "CSS" ? "css" : fw === "GSAP" ? "js" : "tsx";
  const codeFile = join(dir, `MotionLensAnimation.${ext}`);
  const specFile = join(dir, "BLUEPRINT.md");
  const jsonFile = join(dir, "blueprint.json");
  const spec = formatSpec(blueprint);
  await writeFile(codeFile, code || "// no code generated");
  await writeFile(specFile, spec);
  await writeFile(jsonFile, JSON.stringify(blueprint, null, 2));

  const preview = code ? code.split("\n").slice(0, 28).join("\n") : "";
  const text = [
    spec,
    `\n## Saved (full files — no truncation)`,
    `- ${fw} code → ${codeFile}`,
    `- Spec → ${specFile}`,
    `- Blueprint JSON → ${jsonFile}`,
    preview ? `\n## Code preview (first 28 lines — full file saved above)\n\`\`\`${ext}\n${preview}\n…\n\`\`\`` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const content: ToolContent[] = [{ type: "text", text }];
  if (wantStoryboard && frames.length) {
    content.push({ type: "text", text: `## Storyboard (${frames.length} keyframes)` });
    frames.forEach((f, i) => {
      const callouts = (f.annotations ?? []).map((a) => a.label).filter(Boolean);
      const caption =
        `**Keyframe ${i + 1}**${f.label ? ` — ${f.label}` : ""}` +
        (callouts.length ? `\nAnnotations: ${callouts.join("; ")}` : "");
      content.push({ type: "text", text: caption });
      const m = (f.img ?? "").match(/^data:(image\/[\w.+-]+);base64,(.+)$/s);
      if (m) content.push({ type: "image", data: m[2], mimeType: m[1] });
    });
  }
  return { content };
}

const server = new McpServer({ name: "motionlens", version: "1.0.1" });

server.tool(
  "analyze_video",
  "Analyze a local UI-animation video (mp4/mov/webm). Writes a Motion Blueprint + ready-to-paste recreation code to files (so nothing truncates), and returns a summary, the saved file paths, a short code preview, and the storyboard keyframe images. Use this to understand or recreate an animation from a clip on disk.",
  {
    path: z.string().describe("Absolute path to the video file on the user's machine."),
    mode: z
      .enum(["standard", "precision"])
      .optional()
      .describe(
        "Analysis depth. DEFAULT 'standard' (fast, ~40s, core motion). Use 'precision' (multi-pass, ~1-2 min, most ACCURATE — best for the final recreation) ONLY when the user explicitly asks (e.g. says 'precise', 'precision', 'final', 'most accurate'). 'annotated' adds a callout storyboard.",
      ),
    framework: z
      .enum(["Framer Motion", "CSS", "GSAP", "Tailwind", "React Native"])
      .optional()
      .describe(
        "Target framework for the generated code (default 'Framer Motion'). Use whichever the user names; if they mention React/motion use Framer Motion, plain web use CSS, timelines use GSAP.",
      ),
    include_storyboard: z
      .boolean()
      .optional()
      .describe(
        "Also return the storyboard keyframe images (default true). Set false for a faster, text-only result.",
      ),
    save_dir: z
      .string()
      .optional()
      .describe(
        "Directory to write the generated code + blueprint files into. Default: ./motionlens-output in the current working directory. The full code is ALWAYS written to a file so it never gets truncated.",
      ),
  },
  async ({ path, mode, framework, include_storyboard, save_dir }) => {
    try {
      const buf = await readFile(path);
      return await runAnalysis(
        buf,
        basename(path) || "clip.mp4",
        mode ?? "standard",
        framework ?? "Framer Motion",
        include_storyboard ?? true,
        save_dir,
      );
    } catch (e) {
      return {
        isError: true,
        content: [{ type: "text", text: `MotionLens analyze_video failed: ${(e as Error).message}` }],
      };
    }
  },
);

server.tool(
  "analyze_url",
  "Record a live website/app at a URL on THIS machine (headless browser) and analyze its animation into a Motion Blueprint + code, writing files like analyze_video. Best for AUTO-PLAYING motion (page-load / hero entrances, carousels, marquees, loaders) and scroll-triggered reveals. Tap/click-driven interactions won't be captured — record those manually and use analyze_video.",
  {
    url: z.string().describe("The URL to record and analyze, e.g. https://linear.app."),
    interaction: z
      .enum(["load", "scroll"])
      .optional()
      .describe(
        "'load' (default) records the page-load / auto-playing animation; 'scroll' slowly scrolls top→bottom to capture scroll-triggered reveals & parallax.",
      ),
    seconds: z.number().optional().describe("Recording length in seconds (default 10, clamped 3–30)."),
    viewport: z
      .enum(["desktop", "mobile"])
      .optional()
      .describe("'desktop' = 1280×800 (default), 'mobile' = 390×844."),
    mode: z
      .enum(["standard", "precision"])
      .optional()
      .describe("Analysis depth. DEFAULT 'standard' (fast ~40s). Use 'precision' (~2min, most accurate) ONLY when the user asks for it."),
    framework: z
      .enum(["Framer Motion", "CSS", "GSAP", "Tailwind", "React Native"])
      .optional()
      .describe("Target framework for the code (default Framer Motion)."),
    include_storyboard: z.boolean().optional().describe("Return storyboard keyframe images (default true)."),
    save_dir: z.string().optional().describe("Where to write the code + blueprint files (default ./motionlens-output)."),
  },
  async ({ url, interaction, seconds, viewport, mode, framework, include_storyboard, save_dir }) => {
    try {
      const vp = viewport === "mobile" ? { width: 390, height: 844 } : { width: 1280, height: 800 };
      const secs = Math.min(30, Math.max(3, seconds ?? 10));
      const { video, screenshot } = await recordUrl(url, interaction ?? "load", secs, vp);
      return await runAnalysis(
        video,
        "recording.webm",
        mode ?? "standard",
        framework ?? "Framer Motion",
        include_storyboard ?? true,
        save_dir,
        screenshot,
      );
    } catch (e) {
      return {
        isError: true,
        content: [{ type: "text", text: `MotionLens analyze_url failed: ${(e as Error).message}` }],
      };
    }
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
