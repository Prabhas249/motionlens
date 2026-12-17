import type { Blueprint, Frame } from "../../lib/engine";
import type { MeasuredMotion } from "../../lib/engine/types";
import type { Framework } from "../../lib/codegen";
import { hosted } from "./hosted.js";
import { local } from "./local.js";
import { keysFromEnv } from "../../lib/engine/models";

export type Clip = {
  clip: Buffer;
  name: string;
  mode: "standard" | "precision";
  storyboard: boolean;
  focus?: string;
  screenshot?: Buffer | null;
  measured?: MeasuredMotion[];
};
export type Engine = {
  analyze(clip: Clip): Promise<{ blueprint: Blueprint; frames: Frame[] }>;
  code(blueprint: Blueprint, framework: Framework, frames: Frame[]): Promise<string>;
};

/** A MotionLens key means the hosted engine; otherwise your own model key, with everything on this machine. */
export function pickEngine(): Engine {
  if (process.env.MOTIONLENS_API_KEY) return hosted;
  if (Object.values(keysFromEnv()).some(Boolean)) return local;
  throw new Error(
    "no API key is set. Add one to this server's env in your MCP config: GEMINI_API_KEY (free at https://aistudio.google.com) " +
      "or ANTHROPIC_API_KEY to run on this machine with no account, or MOTIONLENS_API_KEY from https://motionlens.dev/settings.",
  );
}
