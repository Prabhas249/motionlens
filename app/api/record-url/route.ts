import { z } from "zod";
import { getProfile } from "@/lib/profile";
import { userIdFromApiKey } from "@/lib/api-key";
import { browserGuest, isBrowserGuest } from "@/lib/browser-guest";
import { r2Put } from "@/lib/r2";
import { allow, guestAllowed, GUEST_LIMIT } from "@/lib/rate-limit";
import { RecordError, recordUrl, type RecordStage } from "@/lib/record-url";
import { serverBrowser } from "@/lib/server-browser";
import { assertPublicUrl, normalizeUrl, UnsafeUrlError } from "@/lib/safe-url";

export const runtime = "nodejs";
export const maxDuration = 120;

// Films a public page for the dashboard and reads its real timings while it
// plays. Free: it returns a clip key and the measured rows, and the caller then
// runs /api/analyze on them, which is where credits are spent.
const Body = z.object({
  url: z.string().trim().min(1).max(2000),
  interaction: z.enum(["load", "scroll", "hover", "click"]).default("load"),
  selector: z.string().trim().max(300).optional(),
  viewport: z.enum(["desktop", "mobile"]).default("desktop"),
  seconds: z.number().int().min(3).max(30).default(8),
});

// What a person can do about each failure. `stage` is also returned, so a failure can be traced.
const FAILED: Record<RecordStage | "unknown", string> = {
  launch: "Our recorder couldn't start. Please try again in a minute.",
  load: "The page didn't load in time. Check the address and try again.",
  element: "Couldn't find that element on the page.",
  still: "Nothing moved on that page while we filmed it. Try Scroll, or a page with an entrance animation.",
  encode: "Couldn't put the film together. Please try again.",
  unknown: "The page couldn't be filmed. Please try again.",
};

const MAX_SHOT = 2 * 1024 * 1024; // the final frame rides back as a data URL; keep the response small

export async function POST(req: Request) {
  const profile = await getProfile();
  const uid = profile?.userId ?? (await userIdFromApiKey(req)) ?? (await browserGuest(true));
  if (!uid) return Response.json({ error: "Please sign in to measure a page." }, { status: 401 });
  const guest = !!profile?.guest || isBrowserGuest(uid);

  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return Response.json({ error: "Send a page address to measure." }, { status: 400 });
  }
  if ((body.interaction === "hover" || body.interaction === "click") && !body.selector) {
    return Response.json({ error: `Say which element to ${body.interaction}, as a CSS selector.` }, { status: 400 });
  }
  if (!(await guestAllowed(req, "film", guest))) {
    return Response.json({ error: GUEST_LIMIT }, { status: 429 });
  }
  if (!allow(`record:${uid}`, 20, 60 * 60_000)) {
    return Response.json({ error: "That's a lot of pages in an hour. Try again a little later." }, { status: 429 });
  }

  const url = normalizeUrl(body.url);
  try {
    await assertPublicUrl(url);
  } catch (e) {
    const msg = e instanceof UnsafeUrlError ? "That address isn't a public web page." : "That doesn't look like a web address.";
    return Response.json({ error: msg }, { status: 400 });
  }

  let rec;
  try {
    const browser = await serverBrowser().catch((e) => {
      throw new RecordError("launch", e);
    });
    rec = await recordUrl(url, {
      browser,
      seconds: body.seconds,
      interaction: body.interaction,
      selector: body.selector,
      mobile: body.viewport === "mobile",
    });
  } catch (e) {
    const stage = e instanceof RecordError ? e.stage : "unknown";
    console.error(`[record-url] failed at ${stage}:`, url, e instanceof Error ? e.message : e);
    const detail = e instanceof RecordError ? e.detail : undefined;
    return Response.json({ error: FAILED[stage], stage, ...(detail && { detail }) }, { status: 502 });
  }

  const clipKey = `${uid}/raw/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.mp4`;
  if (!(await r2Put(clipKey, rec.video, "video/mp4"))) {
    return Response.json({ error: "Couldn't save the recording. Please try again." }, { status: 500 });
  }
  const screenshot = rec.final && rec.final.length <= MAX_SHOT ? `data:image/jpeg;base64,${rec.final.toString("base64")}` : null;
  return Response.json({ url, clipKey, measured: rec.measured, waiting: rec.waiting, screenshot });
}
