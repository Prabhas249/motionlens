import { findBrowser } from "./find-browser";
import type { BrowserChoice } from "./record-url";

/**
 * Chromium for our own server. Serverless hosts (Vercel, AWS Lambda) have no Chrome and a size
 * limit, so they get the slim build from @sparticuz/chromium. Everywhere else (your Mac, Windows
 * PC, a Linux box or a container) uses the real Chrome, or downloads a headless one once.
 */
export async function serverBrowser(): Promise<BrowserChoice> {
  if (process.platform === "linux" && (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)) {
    const chromium = (await import("@sparticuz/chromium")).default;
    // With one CPU, compositing through the software GPU (SwiftShader) left the screencast with a
    // frame or two per recording. Software compositing keeps WebGL working and films ~6x more
    // frames; smaller frames add more again (measured in a 1-CPU Lambda image).
    return {
      executablePath: await chromium.executablePath(),
      args: [...chromium.args, "--disable-gpu-compositing"],
      frameWidth: 960,
    };
  }
  const found = await findBrowser();
  // Chrome refuses to start its sandbox as root, which is how most Docker images run.
  const root = process.platform === "linux" && process.getuid?.() === 0;
  return root ? { ...found, args: [...(found.args ?? []), "--no-sandbox"] } : found;
}
