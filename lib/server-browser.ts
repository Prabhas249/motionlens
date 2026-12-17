import type { BrowserChoice } from "./record-url";

/** Chromium for our own server. On Vercel the Linux binary comes from @sparticuz/chromium; local dev uses Chrome. */
export async function serverBrowser(): Promise<BrowserChoice> {
  if (process.platform === "linux") {
    const chromium = (await import("@sparticuz/chromium")).default;
    return { executablePath: await chromium.executablePath(), args: chromium.args };
  }
  return { executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", args: ["--no-sandbox"] };
}
