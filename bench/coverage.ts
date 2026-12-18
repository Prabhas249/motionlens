// How much of each well-known site's motion MotionLens reads from the running page.
// Local Chrome, no model, no key: `npm run coverage` (or `npm run coverage -- linear.app stripe.com`).
// A low count isn't always a miss: check whether the site's motion is canvas, WebGL, video,
// or waiting to be scrolled into view (the `waiting` column).
import { recordUrl } from "../lib/record-url";
import { findBrowser } from "../lib/find-browser";

const SITES = [
  "linear.app", "vercel.com", "stripe.com", "raycast.com", "framer.com", "arc.net", "resend.com",
  "supabase.com", "clerk.com", "cursor.com", "apple.com", "notion.so", "figma.com", "github.com",
  "tailwindcss.com", "posthog.com", "railway.com", "planetscale.com", "cal.com", "loom.com",
  "pitch.com", "warp.dev", "family.co", "rive.app", "motion.dev",
];

async function main() {
  const sites = process.argv.slice(2).length ? process.argv.slice(2) : SITES;
  const browser = await findBrowser();
  console.log(`${"site".padEnd(18)}${"rows".padStart(5)}${"waiting".padStart(9)}  sources`);
  for (const site of sites) {
    try {
      const r = await recordUrl(`https://${site}`, { seconds: 5, measureOnly: true, browser });
      const src: Record<string, number> = {};
      for (const m of r.measured) src[m.source ?? "?"] = (src[m.source ?? "?"] ?? 0) + 1;
      const sources = Object.entries(src).map(([k, n]) => `${k} ${n}`).join(", ");
      console.log(`${site.padEnd(18)}${String(r.measured.length).padStart(5)}${String(r.waiting).padStart(9)}  ${sources}`);
    } catch (e) {
      console.log(`${site.padEnd(18)}  failed: ${(e as Error).message.slice(0, 80)}`);
    }
  }
}

void main();
