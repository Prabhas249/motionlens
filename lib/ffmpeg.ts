import { existsSync } from "node:fs";
import ffmpegStatic from "ffmpeg-static";

// Bundled ffmpeg binary (has libx264). ffmpeg-static resolves the right binary
// on Vercel's serverless runtime, which otherwise has no ffmpeg at all. Falls
// back to PATH for local dev where a system ffmpeg is usually installed.
// (The binary is also missing when packages are installed with scripts disabled.)
const bundled = ffmpegStatic as unknown as string | null;
export const FFMPEG: string = bundled && existsSync(bundled) ? bundled : "ffmpeg";
