import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  Browser,
  BrowserTag,
  ChromeReleaseChannel,
  computeSystemExecutablePath,
  detectBrowserPlatform,
  install,
  resolveBuildId,
} from "@puppeteer/browsers";
import type { BrowserChoice } from "./record-url";

/**
 * Your own Chrome if there is one (Mac, Windows or Linux), otherwise a small headless build
 * downloaded once to ~/.cache/motionlens. CHROME_PATH overrides both.
 */
export async function findBrowser(): Promise<BrowserChoice> {
  const chosen = process.env.CHROME_PATH;
  if (chosen) {
    if (!existsSync(chosen)) throw new Error(`CHROME_PATH points to ${chosen}, which doesn't exist.`);
    return { executablePath: chosen };
  }
  for (const channel of [ChromeReleaseChannel.STABLE, ChromeReleaseChannel.BETA]) {
    try {
      const executablePath = computeSystemExecutablePath({ browser: Browser.CHROME, channel });
      if (existsSync(executablePath)) return { executablePath };
    } catch {
      /* not installed, or no such channel on this platform */
    }
  }
  try {
    const platform = detectBrowserPlatform();
    if (!platform) throw new Error("this platform isn't supported");
    const { executablePath } = await install({
      browser: Browser.CHROMEHEADLESSSHELL,
      buildId: await resolveBuildId(Browser.CHROMEHEADLESSSHELL, platform, BrowserTag.STABLE),
      cacheDir: join(homedir(), ".cache", "motionlens"),
    });
    return { executablePath };
  } catch (e) {
    throw new Error(`Chrome wasn't found and couldn't be downloaded (${(e as Error).message}). Install Chrome or set CHROME_PATH.`);
  }
}
