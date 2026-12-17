// Runs the analysis on motionlens.dev (or your own deployment) with a MotionLens key.
import type { Blueprint, Frame } from "../../lib/engine";
import type { Clip, Engine } from "./engine";

const API = (process.env.MOTIONLENS_API_URL || "https://motionlens.dev").replace(/\/$/, "");
const KEY = process.env.MOTIONLENS_API_KEY || "";

const authHeaders = (extra: Record<string, string> = {}) => ({ ...extra, Authorization: `Bearer ${KEY}` });

// Derive a proper video MIME type from the file name so the upload isn't tagged
// application/octet-stream (which the engine rejects).
const EXT_MIME: Record<string, string> = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", m4v: "video/x-m4v" };
const mimeFor = (name: string) =>
  EXT_MIME[name.match(/\.([a-zA-Z0-9]+)$/)?.[1]?.toLowerCase() ?? ""] ?? "video/mp4";

// POST to /api/analyze and read the NDJSON stream. Always grab the blueprint; if `includeStoryboard`,
// also wait for the frames line (storyboard keyframes), otherwise abort early for speed.
async function getAnalysis({ clip: buf, name, mode, storyboard: includeStoryboard, focus, screenshot, measured }: Clip): Promise<{ blueprint: Blueprint; frames: Frame[] }> {
  // Resolve the key before the request so a missing key reports itself instead of
  // being re-wrapped as "couldn't reach the engine".
  const headers = authHeaders();

  // The engine never accepts raw bytes in the analyze call — Vercel caps function
  // bodies at 4.5MB, so clips go straight to R2 through a presigned PUT and the
  // analyze call only carries the object key.
  let clipKey: string;
  try {
    const presign = await fetch(`${API}/api/clip-upload-url`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!presign.ok) {
      throw new Error(`upload-url failed (${presign.status}): ${await presign.text().catch(() => "")}`);
    }
    const { url, key } = (await presign.json()) as { url?: string; key?: string };
    if (!url || !key) throw new Error("the engine returned no upload URL");
    clipKey = key;
    const put = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": mimeFor(name) },
      body: new Uint8Array(buf),
    });
    if (!put.ok) throw new Error(`clip upload failed (${put.status})`);
  } catch (e) {
    throw new Error(`Couldn't upload the clip to ${API}: ${(e as Error).message}`);
  }

  const form = new FormData();
  form.append("clipKey", clipKey);
  form.append("mode", mode);
  if (focus) form.append("context", focus);
  // Final-frame screenshot companion → exact colors/sizes/positions (fixes video's literal-accuracy gap).
  if (screenshot) {
    form.append("screenshot", new Blob([new Uint8Array(screenshot)], { type: "image/jpeg" }), "final.jpg");
  }

  if (measured?.length) form.append("measured", JSON.stringify(measured));

  const ac = new AbortController();
  let res: Response;
  try {
    res = await fetch(`${API}/api/analyze`, { method: "POST", headers, body: form, signal: ac.signal });
  } catch (e) {
    throw new Error(
      `Couldn't reach the MotionLens engine at ${API}. Make sure it's running, or set MOTIONLENS_API_URL to your deployed URL. [${(e as Error).message}]`,
    );
  }
  if (!res.ok || !res.body) {
    throw new Error(`analyze failed (${res.status}): ${await res.text().catch(() => "")}`);
  }

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let acc = "";
  let blueprint: Blueprint | null = null;
  let frames: Frame[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      acc += dec.decode(value, { stream: true });
      const lines = acc.split("\n");
      for (let i = 0; i < lines.length - 1; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        try {
          const msg = JSON.parse(line);
          if (msg.type === "blueprint" && msg.blueprint) {
            blueprint = msg.blueprint as Blueprint;
            if (!includeStoryboard) {
              ac.abort();
              return { blueprint, frames: [] };
            }
          } else if (msg.type === "frames") {
            frames = Array.isArray(msg.frames) ? msg.frames : [];
            ac.abort();
            if (blueprint) return { blueprint, frames };
          }
        } catch {
          /* partial / non-JSON line, keep buffering */
        }
      }
      acc = lines[lines.length - 1];
    }
  } catch (e) {
    if ((e as { name?: string }).name !== "AbortError") throw e;
  }
  if (blueprint) return { blueprint, frames };
  throw new Error("no blueprint in response");
}

async function getCode(blueprint: Blueprint, framework: string): Promise<string> {
  const res = await fetch(`${API}/api/generate-code`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ blueprint, framework }),
  });
  if (!res.ok) throw new Error(`code generation failed (${res.status}): ${await res.text().catch(() => "")}`);
  return res.text();
}

export const hosted: Engine = { analyze: getAnalysis, code: getCode };
