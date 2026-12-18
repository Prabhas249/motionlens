import { request as httpsRequest } from "node:https";
import { AwsClient } from "aws4fetch";

// Cloudflare R2 (S3-compatible) — clips live here: free egress, no 50MB cap.
const account = process.env.R2_ACCOUNT_ID || "";
const bucket = process.env.R2_BUCKET || "";
const BASE = `https://${account}.r2.cloudflarestorage.com/${bucket}`;

const r2 = new AwsClient({
  accessKeyId: process.env.R2_ACCESS_KEY_ID || "",
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "",
  service: "s3",
  region: "auto",
});

// Object keys are "<userId>/<folder>/<file>". Empty, "." and ".." segments
// would be collapsed by URL normalisation and land on a different object.
export function isSafeKey(key: string): boolean {
  if (!key || key.length > 512 || key.includes("\\")) return false;
  return key.split("/").every((seg) => seg !== "" && seg !== "." && seg !== "..");
}

function objUrl(key: string): string {
  if (!isSafeKey(key)) throw new Error("Invalid object key");
  return `${BASE}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

// Presigned PUT so the browser uploads the clip straight to R2 (no size limit).
export async function presignPut(key: string, expires = 600): Promise<string> {
  const url = new URL(objUrl(key));
  url.searchParams.set("X-Amz-Expires", String(expires));
  const signed = await r2.sign(new Request(url, { method: "PUT" }), {
    aws: { signQuery: true },
  });
  return signed.url;
}

// Presigned GET so the browser can replay a saved clip.
export async function presignGet(key: string, expires = 3600): Promise<string> {
  const url = new URL(objUrl(key));
  url.searchParams.set("X-Amz-Expires", String(expires));
  const signed = await r2.sign(new Request(url, { method: "GET" }), {
    aws: { signQuery: true },
  });
  return signed.url;
}

// Server-side download of the raw clip to feed Gemini (free egress on R2).
export async function r2GetBytes(key: string): Promise<Buffer | null> {
  const res = await r2.fetch(objUrl(key), { method: "GET" });
  if (!res.ok) return null;
  return Buffer.from(await res.arrayBuffer());
}

// Size of an object in bytes, or null when there's no such object. Reads only the headers.
export async function r2Size(key: string): Promise<number | null> {
  const res = await r2.fetch(objUrl(key), { method: "HEAD" });
  if (!res.ok) return null;
  const size = Number(res.headers.get("content-length"));
  return Number.isFinite(size) ? size : null;
}

// Server-side upload of the compressed clip we keep for replay.
// NOT via fetch: Vercel's runtime streams multi-MB fetch bodies as
// Transfer-Encoding: chunked with no Content-Length, and R2 rejects that with
// 411 MissingContentLength (small bodies get buffered, which is why this only
// broke for real clips/storyboards). A presigned URL + node:https with an
// explicit Content-Length sidesteps the fetch wrapper entirely — the exact
// path the browser upload already uses.
export async function r2Put(key: string, body: Buffer, contentType: string): Promise<boolean> {
  const url = new URL(await presignPut(key, 600));
  return new Promise((resolve) => {
    const req = httpsRequest(
      {
        hostname: url.hostname,
        path: url.pathname + url.search,
        method: "PUT",
        headers: { "Content-Type": contentType, "Content-Length": body.length },
      },
      (res) => {
        res.resume();
        res.on("end", () => resolve((res.statusCode ?? 0) >= 200 && (res.statusCode ?? 0) < 300));
      },
    );
    req.on("error", () => resolve(false));
    req.end(body);
  });
}

export async function r2Delete(key: string): Promise<void> {
  try {
    await r2.fetch(objUrl(key), { method: "DELETE" });
  } catch {
    /* best effort */
  }
}

// Delete everything a user owns, including objects no database row points at.
export async function r2DeletePrefix(prefix: string): Promise<void> {
  if (!/^[0-9a-f-]{36}\/$/i.test(prefix)) throw new Error("Refusing to delete an unscoped prefix");
  for (let page = 0; page < 50; page++) {
    const res = await r2.fetch(`${BASE}?list-type=2&max-keys=500&prefix=${encodeURIComponent(prefix)}`);
    if (!res.ok) throw new Error(`R2 list failed (${res.status})`);
    const keys = [...(await res.text()).matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1]);
    if (!keys.length) return;
    await Promise.all(keys.map((k) => r2Delete(k)));
  }
}
