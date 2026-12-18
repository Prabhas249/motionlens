import { userIdFromApiKey } from "@/lib/api-key";
import { browserGuest, guestExtraAllowed, isBrowserGuest } from "@/lib/browser-guest";
import { generateCode, isFramework } from "@/lib/codegen";
import { keysFromEnv } from "@/lib/engine";
import { allow } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_BLUEPRINT_CHARS = 200_000;

export async function POST(req: Request) {
  // Signed-in users only — otherwise this is an open proxy to our model key.
  // The local MCP server has no cookies, so it authenticates with the same
  // scoped API key it uses for analysis; a key is still a real account.
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const uid = user?.id ?? (await userIdFromApiKey(req)) ?? (await browserGuest());
  if (!uid) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (isBrowserGuest(uid) && !guestExtraAllowed(req, "code")) {
    return Response.json({ error: "Too many code requests. Try again in an hour." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const { blueprint, framework = "Framer Motion", refine, frames } = body ?? {};
  if (!blueprint || typeof blueprint !== "object" || Array.isArray(blueprint)) {
    return Response.json({ error: "No blueprint provided." }, { status: 400 });
  }
  if (JSON.stringify(blueprint).length > MAX_BLUEPRINT_CHARS) {
    return Response.json({ error: "That blueprint is too large." }, { status: 413 });
  }
  if (!isFramework(framework)) return Response.json({ error: "Unknown framework." }, { status: 400 });
  // Code generation is free with an analysis, so it needs its own ceiling.
  if (!allow(`code:${uid}`, 20, 60 * 60_000)) {
    return Response.json({ error: "Too many code requests. Try again in an hour." }, { status: 429 });
  }

  try {
    const { code, usage } = await generateCode({
      keys: keysFromEnv(),
      blueprint,
      framework,
      refine,
      frames: Array.isArray(frames) ? frames.filter((f): f is string => typeof f === "string") : undefined,
      signal: req.signal, // a newer request replaced this one, or the tab closed: stop spending
    });
    console.log(`[codegen] ${framework} calls=${usage.calls} usd=${usage.usd.toFixed(4)} models=${JSON.stringify(usage.models)}`);
    return new Response(code, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  } catch (e) {
    if (req.signal.aborted) return new Response(null, { status: 499 });
    console.error("[codegen] failed:", e);
    return Response.json({ error: "The MotionLens engine is busy right now. Please try again in a few minutes." }, { status: 503 });
  }
}
