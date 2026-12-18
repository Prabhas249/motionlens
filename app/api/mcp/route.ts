import { z } from "zod";
import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { userIdFromApiKey, adminClient } from "@/lib/api-key";
import { isSafeKey, presignPut, r2Put, r2Size } from "@/lib/r2";
import type { MeasuredMotion } from "@/lib/engine/types";
import { recordUrl, type Recording } from "@/lib/record-url";
import { serverBrowser } from "@/lib/server-browser";
import { assertPublicUrl, fetchPublic, readCapped, UnsafeUrlError } from "@/lib/safe-url";

export const runtime = "nodejs";
// analyze_clip proxies a full analysis run (up to ~3min on precision).
export const maxDuration = 300;

// Remote MCP for MotionLens — add to Claude Code / Cursor with ONE url:
//   https://motionlens.dev/api/mcp  +  Authorization: Bearer mlk_…
// Auth = the API keys from the /mcp page. Streamable HTTP only (no SSE).

const EXT_BY_TYPE: Record<string, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "video/x-m4v": "m4v",
};
const MAX_CLIP_BYTES = 80 * 1024 * 1024;

type Auth = { userId: string; origin: string; token: string };

function authOf(extra: unknown): Auth {
  const a = (extra as { authInfo?: { token?: string; extra?: Record<string, unknown> } })?.authInfo;
  return {
    userId: String(a?.extra?.userId || ""),
    origin: String(a?.extra?.origin || "https://motionlens.dev"),
    token: String(a?.token || ""),
  };
}

const text = (value: unknown) => ({
  content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }],
});

// Shared back half of both analyze tools: stage the clip bytes in R2 under the
// caller's prefix, run the real pipeline via /api/analyze (API-key auth), and
// read the blueprint off the NDJSON stream.
async function stageAndAnalyze(
  auth: Auth,
  buf: Buffer,
  ext: string,
  ctype: string,
  mode: string | undefined,
  context: string | undefined,
  measured: MeasuredMotion[] = [],
) {
  const clipKey = `${auth.userId}/mcp/${crypto.randomUUID()}.${ext}`;
  if (!(await r2Put(clipKey, buf, ctype))) {
    return text("Couldn't stage the clip — please try again.");
  }
  return analyzeKey(auth, clipKey, mode, context, measured);
}

// Runs the real pipeline on a clip already in R2 under the caller's prefix.
async function analyzeKey(
  auth: Auth,
  clipKey: string,
  mode: string | undefined,
  context: string | undefined,
  measured: MeasuredMotion[] = [],
) {
  const form = new FormData();
  form.set("clipKey", clipKey);
  form.set("mode", mode || "standard"); // the API maps non-precision to the standard (annotated) pipeline
  if (context?.trim()) form.set("context", context.trim());
  if (measured.length) form.set("measured", JSON.stringify(measured));
  const res = await fetch(`${auth.origin}/api/analyze`, {
    method: "POST",
    headers: { "x-api-key": auth.token },
    body: form,
  });
  if (!res.ok) {
    let msg = `Analysis failed (HTTP ${res.status}).`;
    try { msg = ((await res.json()) as { error?: string }).error || msg; } catch { /* keep default */ }
    return text(msg);
  }
  const ndjson = await res.text();
  let blueprint: unknown = null;
  let analysisId: string | null = null;
  let cached = false;
  for (const line of ndjson.split("\n")) {
    if (!line.trim()) continue;
    try {
      const msg = JSON.parse(line);
      if (msg.type === "blueprint") {
        blueprint = msg.blueprint;
        analysisId = typeof msg.analysisId === "string" ? msg.analysisId : null;
        cached = msg.cached === true;
      }
    } catch { /* skip partial lines */ }
  }
  if (!blueprint) return text("The engine returned no blueprint — please try again.");
  return text({
    analysis_id: analysisId,
    open_in_dashboard: analysisId ? `https://motionlens.dev/dashboard?a=${analysisId}` : undefined,
    ...(cached ? { cached: "Same clip and settings as an earlier run: returned that analysis, no credits spent." } : {}),
    blueprint,
  });
}

const handler = createMcpHandler(
  (server) => {
    server.tool(
      "upload_clip",
      "Get a one-time upload link for a video file on the user's machine (mp4/mov/webm/m4v, up to 80MB). Run the returned curl command in a terminal, then call analyze_clip with the returned clip_key. Free; the link works for 15 minutes.",
      {
        file_name: z.string().max(200).describe("The file's name, e.g. hover.mp4, so the clip keeps its type."),
      },
      async ({ file_name }, extra) => {
        const auth = authOf(extra);
        if (!auth.userId) return text("Not authorized.");
        const ext = file_name.match(/\.(mp4|mov|webm|m4v)$/i)?.[1]?.toLowerCase();
        if (!ext) return text("Only mp4, mov, webm and m4v files can be analyzed.");
        const ctype = Object.keys(EXT_BY_TYPE).find((t) => EXT_BY_TYPE[t] === ext) || "video/mp4";
        const clipKey = `${auth.userId}/raw/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
        const url = await presignPut(clipKey, 900);
        const quote = (v: string) => `'${v.replace(/'/g, `'\\''`)}'`;
        return text({
          clip_key: clipKey,
          upload_command: `curl -sSf -X PUT -H ${quote(`Content-Type: ${ctype}`)} --upload-file <path-to-${file_name}> ${quote(url)}`,
          next: "Replace <path-to-…> with the file's path, run the command, then call analyze_clip with this clip_key.",
        });
      },
    );

    server.tool(
      "analyze_clip",
      "Analyze a UI animation clip (mp4/mov/webm, ≤30s standard, ≤10s precision) into a Motion Blueprint — exact timings, easings, transforms and an agent-ready prompt for recreating the animation. Give either `video_url` (a direct file URL) or `clip_key` (a clip on this machine, uploaded with upload_clip first). Spends the user's MotionLens credits (standard 2 / precision 3). Takes 1–3 minutes.",
      {
        video_url: z.string().url().optional().describe("Direct https URL of the clip (a file URL, not a page)."),
        clip_key: z.string().max(512).optional().describe("The clip_key upload_clip returned, after its curl command has run."),
        mode: z.enum(["standard", "precision"]).optional()
          .describe("standard = blueprint + storyboard (default) · precision = deepest multi-pass, ≤10s clips"),
        context: z.string().max(500).optional()
          .describe("Optional focus, e.g. 'focus on the card hover, ignore the cursor'."),
      },
      async ({ video_url, clip_key, mode, context }, extra) => {
        const auth = authOf(extra);
        if (!auth.userId) return text("Not authorized.");
        if (!video_url === !clip_key) {
          return text("Give exactly one of `video_url` or `clip_key`. For a file on this machine, call upload_clip first.");
        }
        if (clip_key) {
          // A key can only name a clip in the caller's own folder.
          if (!clip_key.startsWith(`${auth.userId}/`) || !isSafeKey(clip_key)) {
            return text("That clip_key isn't one of yours. Call upload_clip to get a new one.");
          }
          const size = await r2Size(clip_key);
          if (size === null) {
            return text("No clip has been uploaded to that clip_key yet. Run the curl command upload_clip returned (it works for 15 minutes), then call analyze_clip again.");
          }
          if (size > MAX_CLIP_BYTES) return text("Clip is over 80MB — trim or compress it first.");
          if (size < 1024) return text("The uploaded file is too small to be a video. Check the path in the curl command.");
          return analyzeKey(auth, clip_key, mode, context);
        }
        if (!video_url) return text("Give `video_url` or `clip_key`.");

        // Pull the clip server-side (the user's agent only has a URL).
        let clip: Response;
        try {
          clip = await fetchPublic(video_url);
        } catch (e) {
          if (e instanceof UnsafeUrlError) return text(`Couldn't fetch ${video_url} — ${e.message}`);
          return text(`Couldn't fetch ${video_url} — is it reachable?`);
        }
        if (!clip.ok || !clip.body) return text(`Couldn't fetch the clip (HTTP ${clip.status}).`);
        const ctype = (clip.headers.get("content-type") || "").split(";")[0].trim();
        // Stop reading at the cap instead of buffering whatever the URL sends.
        const buf = await readCapped(clip, MAX_CLIP_BYTES);
        if (!buf) return text("Clip is over 80MB — trim or compress it first.");
        if (buf.byteLength < 1024) return text("That URL didn't return a video file.");
        const ext =
          EXT_BY_TYPE[ctype] ||
          (video_url.match(/\.(mp4|mov|webm|m4v)(\?|$)/i)?.[1] || "mp4").toLowerCase();
        return stageAndAnalyze(auth, buf, ext, ctype || "video/mp4", mode, context);
      },
    );

    server.tool(
      "analyze_url",
      "Open a live page in a headless browser, film its animation and read the real durations, easings, delays and staggers out of the running page (CSS, Web Animations, and libraries that write inline styles such as GSAP). Returns a Motion Blueprint; its `measured` rows come from the page itself, so prefer them over estimates (an easing marked ≈ is the closest fit). Use `interaction` for scroll reveals, hover states and click-driven motion. Canvas/WebGL/video motion is estimated from the film. Spends credits (standard 2 / precision 3). Takes 1–3 minutes.",
      {
        url: z.string().url().describe("The page to record, e.g. https://feather.computer."),
        seconds: z.number().int().min(3).max(30).optional()
          .describe("How long to record (default 10; capped at 10 in precision mode, 30 in standard)."),
        interaction: z.enum(["load", "scroll", "hover", "click"]).optional()
          .describe("What to film: load = entrance/auto-playing motion (default), scroll = scroll-triggered reveals, hover/click = the element given by `selector`."),
        selector: z.string().max(300).optional()
          .describe("CSS selector of the element to hover or click, e.g. 'nav a:first-child'."),
        viewport: z.enum(["desktop", "mobile"]).optional().describe("desktop 1440×900 (default) or mobile 390×844."),
        mode: z.enum(["standard", "precision"]).optional()
          .describe("standard = blueprint + storyboard (default) · precision = deepest multi-pass"),
        context: z.string().max(500).optional()
          .describe("Optional focus, e.g. 'focus on the hero cards, ignore the nav'."),
      },
      async ({ url, seconds, interaction, selector, viewport, mode, context }, extra) => {
        const auth = authOf(extra);
        if (!auth.userId) return text("Not authorized.");
        const capS = mode === "precision" ? 10 : 30;
        const recS = Math.min(seconds || 10, capS);
        let rec: Recording;
        try {
          await assertPublicUrl(url);
          rec = await recordUrl(url, { browser: await serverBrowser(), seconds: recS, interaction, selector, mobile: viewport === "mobile" });
        } catch (e) {
          return text(`Couldn't record ${url} — ${e instanceof Error ? e.message : "the page failed to load."}`);
        }
        return stageAndAnalyze(auth, rec.video, "mp4", "video/mp4", mode, context, rec.measured);
      },
    );

    server.tool(
      "get_analysis",
      "Fetch a saved MotionLens analysis (Motion Blueprint + any generated code) by id — e.g. one from list_analyses or a dashboard link (?a=<id>).",
      { id: z.string().uuid().describe("The analysis id.") },
      async ({ id }, extra) => {
        const { userId } = authOf(extra);
        if (!userId) return text("Not authorized.");
        const { data } = await adminClient()
          .from("analyses")
          .select("id, title, mode, blueprint, code, created_at")
          .eq("id", id)
          .eq("user_id", userId)
          .maybeSingle();
        if (!data) return text("No analysis with that id on this account.");
        return text(data);
      },
    );

    server.tool(
      "list_analyses",
      "List the user's recent MotionLens analyses (id, title, mode, created_at) — use get_analysis for the full blueprint.",
      {},
      async (_args, extra) => {
        const { userId } = authOf(extra);
        if (!userId) return text("Not authorized.");
        const { data } = await adminClient()
          .from("analyses")
          .select("id, title, mode, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(15);
        return text({ analyses: data ?? [] });
      },
    );
  },
  {
    serverInfo: { name: "motionlens", version: "1.0.0" },
  },
  {
    basePath: "/api", // handler mounted at app/api/mcp/route.ts → streamable endpoint "/api/mcp"
    disableSse: true,
  },
);

// Bearer mlk_… keys (created in Settings → MCP) are the whole auth story.
const verifyToken = async (req: Request, bearerToken?: string) => {
  if (!bearerToken?.startsWith("mlk_")) return undefined;
  const userId = await userIdFromApiKey(req);
  if (!userId) return undefined;
  return {
    token: bearerToken,
    clientId: userId,
    scopes: [],
    extra: { userId, origin: new URL(req.url).origin },
  };
};

const authed = withMcpAuth(handler, verifyToken, { required: true });

export { authed as GET, authed as POST, authed as DELETE };
