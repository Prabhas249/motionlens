// Runs the whole engine on this machine with the user's own model key. Nothing goes to motionlens.dev.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { generateCode } from "../../lib/codegen";
import { analyze, getDuration } from "../../lib/engine";
import { keysFromEnv } from "../../lib/engine/models";
import type { Engine } from "./engine.js";

const LIMIT_S = { standard: 30, precision: 10 };

export const local: Engine = {
  async analyze({ clip, name, mode, storyboard, focus, screenshot, measured }) {
    const dir = await mkdtemp(join(tmpdir(), "motionlens-"));
    try {
      const videoPath = join(dir, `clip${extname(name).toLowerCase() || ".mp4"}`);
      await writeFile(videoPath, clip);
      const seconds = await getDuration(videoPath);
      if (seconds > LIMIT_S[mode] + 1.5) {
        throw new Error(`this clip is ${Math.round(seconds)}s; ${mode} mode takes up to ${LIMIT_S[mode]}s. Trim it and try again.`);
      }
      const result = await analyze({
        keys: keysFromEnv(),
        videoPath,
        mode: mode === "precision" ? "precision" : "annotated",
        focus: focus ?? "",
        screenshot: screenshot ? { mimeType: "image/jpeg", data: screenshot } : undefined,
        measured,
      });
      const frames = storyboard ? await result.storyboard() : [];
      return { blueprint: result.blueprint, frames };
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  },

  async code(blueprint, framework, frames) {
    return (await generateCode({ keys: keysFromEnv(), blueprint, framework, frames: frames.map((f) => f.img) })).code;
  },
};
