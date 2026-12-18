import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { adminClient, userIdFromApiKey } from "@/lib/api-key";
import { browserGuest } from "@/lib/browser-guest";
import {
  analyze,
  getDuration,
  keysFromEnv,
  type Frame,
  type Mode,
} from "@/lib/engine";
import { classify } from "@/lib/engine/models";
import { parseMeasured } from "@/lib/engine/measured";
import { FFMPEG } from "@/lib/ffmpeg";
import { guestAllowed, GUEST_LIMIT } from "@/lib/rate-limit";
import { isSafeKey, r2Delete, r2GetBytes, r2Put } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";

const pexecFile = promisify(execFile);

export const runtime = "nodejs";
// The clip re-encode/persist step runs last, so it is the first casualty of a timeout.
export const maxDuration = 300;

const MAX_SCREENSHOT_BYTES = 4 * 1024 * 1024;

// This route is auth, credits, storage and streaming. The analysis itself is lib/engine.

export async function POST(req: Request) {
  let dir: string | null = null;
  let rawKey: string | null = null; // raw R2 upload to clean up on any exit path
  let analysisId: string | null = null; // set once the analysis row is saved
  // Credit bookkeeping — so we can refund the run if the engine errors after charging.
  let supa:
    | Awaited<ReturnType<typeof createClient>>
    | ReturnType<typeof adminClient>
    | null = null;
  let charged = false;
  let creditCost = 2; // credits this run spends (Annotated 2 / Precision 3) — for refund on error
  // Set once the credit is consumed; picks the right RPC for the auth method.
  let refund: () => Promise<void> = async () => {};
  try {
    const keys = keysFromEnv();
    if (!Object.values(keys).some(Boolean)) {
      return Response.json(
        {
          error:
            "MotionLens engine isn't configured — add your API key to .env.local and restart.",
        },
        { status: 500 },
      );
    }

    const form = await req.formData();
    // The client uploads the clip to Storage and sends only its path here — this
    // keeps the request body tiny (Vercel caps function bodies at 4.5MB).
    const clipKey = form.get("clipKey");
    if (typeof clipKey !== "string" || !clipKey) {
      return Response.json({ error: "No video uploaded." }, { status: 400 });
    }

    // Mode decides how many credits the run spends: Annotated 2, Precision 3.
    // Standard mode was RETIRED (July 2) — anything that isn't "precision"
    // (including legacy "standard" from old clients) runs as Annotated.
    const modeRaw = form.get("mode");
    const mode: Mode = modeRaw === "precision" ? "precision" : "annotated";
    creditCost = mode === "precision" ? 3 : 2;

    // --- auth + mode-weighted credit gate ---
    // Browser callers carry a session cookie; programmatic callers (the
    // MotionLens MCP) send an API key. Either way we end with `uid` + a db
    // client whose writes work for that method (service role for key auth,
    // since RLS policies key off auth.uid()).
    supa = await createClient();
    const {
      data: { user },
    } = await supa.auth.getUser();
    let uid = user?.id ?? null;
    const viaKey = !uid;
    if (!uid) {
      uid = await userIdFromApiKey(req);
      if (uid) supa = adminClient();
    }
    // No account and no key: a browser guest. Free, capped per address per day,
    // and the result is kept in the visitor's browser instead of our database.
    let browser = false;
    if (!uid) {
      uid = await browserGuest();
      browser = !!uid;
    }
    if (!uid) {
      return Response.json(
        { error: "Please sign in to run an analysis." },
        { status: 401 },
      );
    }
    if (!(await guestAllowed(req, "run", browser || !!user?.is_anonymous))) {
      return Response.json({ error: GUEST_LIMIT }, { status: 429 });
    }
    const sb = supa;
    // Ownership: a client may only analyze clips it uploaded. Set rawKey (the
    // object we clean up) only AFTER this check so we never delete someone else's.
    // A plain prefix test is not enough: "<uid>/../<other>/clip.mp4" starts
    // with the caller's id but resolves to someone else's object.
    if (!clipKey.startsWith(`${uid}/`) || !isSafeKey(clipKey)) {
      return Response.json({ error: "Invalid clip." }, { status: 403 });
    }
    rawKey = clipKey;

    const context = form.get("context");
    const focus = typeof context === "string" ? context.trim() : "";

    // Optional sharp still of the end state: exact colors, sizes and layout.
    const shot = form.get("screenshot");
    const screenshot =
      shot instanceof File && shot.size > 0 && shot.size <= MAX_SCREENSHOT_BYTES
        ? {
            mimeType: shot.type || "image/png",
            data: Buffer.from(await shot.arrayBuffer()),
          }
        : undefined;
    // Animations read from the live page (URL analyses only).
    const measured = parseMeasured(form.get("measured"));

    // Pull the raw clip from R2 (free egress, no size cap).
    const bytes = await r2GetBytes(clipKey);
    if (!bytes) {
      return Response.json(
        { error: "Couldn't read the uploaded clip — please try again." },
        { status: 400 },
      );
    }

    // The same clip with the same settings gives the same answer, so a repeat run
    // returns the caller's own earlier analysis and spends nothing. Browser guests
    // keep their runs in their own browser, so there is nothing here to reuse.
    const inputHash = hashInputs(bytes, mode, focus, screenshot?.data, measured);
    if (!browser) {
      const hit = await cachedAnalysis(sb, uid, inputHash);
      if (hit) {
        console.log(`[engine] cache hit analysis=${hit.id} mode=${mode} credits_charged=0`);
        return ndjson([
          { type: "blueprint", blueprint: hit.blueprint, mode, analysisId: hit.id, cached: true },
          { type: "frames", frames: hit.frames },
        ]);
      }
    }

    if (!browser) {
      // New users start with 5 credits (see the profiles migration). The RPC
      // atomically deducts `creditCost` and returns what's left, or NULL if short.
      const { data: remaining, error: creditErr } = viaKey
        ? await sb.rpc("consume_credit_by_user", {
            p_user: uid,
            p_amount: creditCost,
          })
        : await sb.rpc("consume_credit", { p_amount: creditCost });
      if (creditErr) {
        return Response.json(
          { error: "Couldn't check your credits — please try again." },
          { status: 500 },
        );
      }
      if (remaining === null || remaining === undefined) {
        return Response.json(
          {
            error: `Not enough credits — a ${mode} analysis costs ${creditCost}. Upgrade for more.`,
          },
          { status: 402 },
        );
      }
      charged = true;
      refund = async () => {
        try {
          if (viaKey)
            await sb.rpc("refund_credit_by_user", {
              p_user: uid,
              p_amount: creditCost,
            });
          else await sb.rpc("refund_credit", { p_amount: creditCost });
        } catch {
          /* best effort */
        }
      };
    }
    const ext = (
      clipKey.match(/\.(mp4|mov|webm|m4v)$/i)?.[1] || "mp4"
    ).toLowerCase();
    dir = await mkdtemp(join(tmpdir(), "ml-"));
    const clipPath = join(dir, `clip.${ext}`);
    await writeFile(clipPath, bytes);

    // Enforce the mode clip caps (Annotated 30s, Precision 10s) BEFORE
    // any model spend — the client checks too, but the API must not trust it.
    // Small tolerance so a 30.4s trim isn't rejected.
    const capS = mode === "precision" ? 10 : 30;
    const durS = await getDuration(clipPath);
    if (durS > capS + 1.5) {
      if (charged) await refund();
      return Response.json(
        {
          error: `${mode === "precision" ? "Precision" : "Standard"} mode caps clips at ${capS}s — this one is ${Math.round(durS)}s. Trim it${mode === "precision" ? " or use Standard" : ""} and try again.`,
        },
        { status: 400 },
      );
    }

    const result = await analyze({
      keys,
      videoPath: clipPath,
      mode,
      focus,
      screenshot,
      measured,
    });
    const { blueprint } = result;
    const workDir = dir;
    dir = null; // the stream below owns cleanup from here

    // Save to history (best effort). Keep the id so we can attach the compressed
    // clip after streaming (see the stream's finally below).
    if (!browser)
      try {
        const title =
          typeof blueprint?.summary === "string" && blueprint.summary.trim()
            ? blueprint.summary.trim().slice(0, 90)
            : "Untitled analysis";
        const { data: row, error } = await supa
          .from("analyses")
          .insert({ user_id: uid, title, mode, blueprint, input_hash: inputHash })
          .select("id")
          .single();
        if (error)
          console.error("[persist] analysis insert failed:", error.message);
        analysisId = (row?.id as string) ?? null;
      } catch {
        /* ignore history write failures */
      }

    // Stream NDJSON: blueprint line first (renders immediately), then the frames line.
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        let frames: Frame[] = [];
        // A client may hang up once it has what it needs; the run still has to be saved and cleaned up.
        const send = (msg: object) => {
          try {
            controller.enqueue(enc.encode(JSON.stringify(msg) + "\n"));
          } catch {
            /* client gone */
          }
        };
        try {
          send({ type: "blueprint", blueprint, mode, analysisId });
          frames = await result.storyboard();
          send({ type: "frames", frames });
        } finally {
          const u = result.usage;
          console.log(
            `[engine] ${mode} credits_charged=${charged ? creditCost : 0} calls=${u.calls} retries=${u.retries} in=${u.inTokens} out=${u.outTokens} usd=${u.usd.toFixed(4)} models=${JSON.stringify(u.models)} steps=${JSON.stringify(u.steps)} attempts=${JSON.stringify(u.attempts)}`,
          );
          // Persist the clip + storyboard to R2 so History can replay them. Done
          // BEFORE closing so the function stays alive (Vercel can freeze once the
          // response is sent). analyses has no UPDATE RLS policy → service role.
          if (analysisId) {
            const media: Record<string, string> = {};
            // Storyboard frames → R2 (json blob) for reopening.
            if (frames.length) {
              try {
                const framesKey = `${uid}/frames/${analysisId}.json`;
                if (
                  await r2Put(
                    framesKey,
                    Buffer.from(JSON.stringify(frames)),
                    "application/json",
                  )
                ) {
                  media.frames_key = framesKey;
                } else {
                  console.error(
                    `[persist] frames r2Put not-ok for ${analysisId}`,
                  );
                }
              } catch (e) {
                // keep the analysis even if the storyboard copy fails
                console.error(
                  `[persist] frames upload failed for ${analysisId}:`,
                  e,
                );
              }
            } else {
              console.error(
                `[persist] no frames to save for ${analysisId} (storyboard empty)`,
              );
            }
            // Compressed 720p clip → R2 for replay.
            {
              const outPath = join(workDir, "keep.mp4");
              try {
                await pexecFile(FFMPEG, [
                  "-y",
                  "-i",
                  clipPath,
                  "-vf",
                  "scale=-2:'min(720,ih)'",
                  "-c:v",
                  "libx264",
                  "-crf",
                  "30",
                  "-preset",
                  "veryfast",
                  "-movflags",
                  "+faststart",
                  "-an",
                  outPath,
                ]);
                const small = await readFile(outPath);
                const clipKeyFinal = `${uid}/clips/${analysisId}.mp4`;
                if (await r2Put(clipKeyFinal, small, "video/mp4")) {
                  media.clip_key = clipKeyFinal;
                } else {
                  console.error(
                    `[persist] clip r2Put not-ok for ${analysisId}`,
                  );
                }
              } catch (e) {
                // keep the analysis even if the clip copy fails
                console.error(
                  `[persist] clip compress/upload failed for ${analysisId}:`,
                  e,
                );
              }
            }
            if (Object.keys(media).length) {
              try {
                const { error } = await adminClient()
                  .from("analyses")
                  .update(media)
                  .eq("id", analysisId);
                if (error)
                  console.error(
                    `[persist] media update failed for ${analysisId}:`,
                    error.message,
                  );
              } catch (e) {
                console.error(
                  `[persist] media update threw for ${analysisId}:`,
                  e,
                );
              }
            }
          }
          try {
            controller.close();
          } catch {
            /* client gone */
          }
          await rm(workDir, { recursive: true, force: true }).catch(() => {});
        }
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    // The run failed after we charged a credit — give it back (best effort).
    if (charged) await refund();
    console.error("[engine] run failed:", err);
    if (classify(err) !== "fatal") {
      return Response.json(
        {
          error: `The MotionLens engine is busy right now.${charged ? " Your credits were refunded." : ""} Please try again in a few minutes.`,
        },
        { status: 503 },
      );
    }
    const raw = err instanceof Error ? err.message : "Unknown error";
    // Never leak the underlying provider in user-facing errors — the engine is "MotionLens".
    const clean = raw.replace(
      /generativelanguage|google generative ai|googleapis?|google[- ]?genai|gemini|google|anthropic|claude|openai|openrouter/gi,
      "the engine",
    );
    return Response.json(
      { error: `MotionLens engine error: ${clean}` },
      { status: 500 },
    );
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {});
    // Remove the RAW R2 upload on every exit path (we keep only the compressed copy).
    if (rawKey) await r2Delete(rawKey);
  }
}

type Db = Awaited<ReturnType<typeof createClient>> | ReturnType<typeof adminClient>;

/** Everything that changes what the engine returns, as one sha256. */
function hashInputs(
  clip: Buffer,
  mode: Mode,
  focus: string,
  screenshot: Buffer | undefined,
  measured: unknown[],
): string {
  const h = createHash("sha256");
  for (const part of [
    createHash("sha256").update(clip).digest("hex"),
    mode,
    focus,
    screenshot ? createHash("sha256").update(screenshot).digest("hex") : "",
    measured.length ? JSON.stringify(measured) : "",
  ]) {
    h.update(part).update("\0");
  }
  return h.digest("hex");
}

/** The caller's own earlier run with the same inputs, with its storyboard, or null. */
async function cachedAnalysis(db: Db, uid: string, inputHash: string) {
  try {
    const { data, error } = await db
      .from("analyses")
      .select("id, blueprint, frames_key")
      .eq("user_id", uid) // never another account's run, whichever client this is
      .eq("input_hash", inputHash)
      .not("frames_key", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data?.blueprint || !data.frames_key) return null;
    const raw = await r2GetBytes(data.frames_key as string);
    if (!raw) return null;
    const frames = JSON.parse(raw.toString("utf8")) as Frame[];
    if (!Array.isArray(frames)) return null;
    return { id: data.id as string, blueprint: data.blueprint, frames };
  } catch {
    return null; // a cache miss is never an error
  }
}

function ndjson(messages: object[]): Response {
  return new Response(messages.map((m) => JSON.stringify(m) + "\n").join(""), {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
