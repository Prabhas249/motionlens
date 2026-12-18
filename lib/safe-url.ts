import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

// Guard for every URL the server fetches or opens on a caller's behalf (the MCP
// analyze_clip / analyze_url tools). Without it a caller could point us at
// localhost, the cloud metadata address or a private network and read the
// response back through the analysis.

export class UnsafeUrlError extends Error {}

/** People paste "linear.app"; a browser needs the scheme. */
export function normalizeUrl(raw: string): string {
  const s = raw.trim();
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`;
}

function ipv4IsPrivate(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local + cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224 // multicast + reserved
  );
}

function ipIsPrivate(ip: string): boolean {
  if (isIP(ip) === 4) return ipv4IsPrivate(ip);
  const v6 = ip.toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v6);
  if (mapped) return ipv4IsPrivate(mapped[1]);
  return (
    v6 === "::" ||
    v6 === "::1" ||
    v6.startsWith("fc") || // unique local
    v6.startsWith("fd") ||
    v6.startsWith("fe8") || // link-local fe80::/10
    v6.startsWith("fe9") ||
    v6.startsWith("fea") ||
    v6.startsWith("feb") ||
    v6.startsWith("ff") || // multicast
    v6.startsWith("::ffff:") // any other v4-mapped form
  );
}

// Throws UnsafeUrlError unless `raw` is an http(s) URL whose host resolves only
// to public addresses. Returns the parsed URL.
export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeUrlError("That isn't a valid URL.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new UnsafeUrlError("Only http and https URLs are supported.");
  }
  if (url.username || url.password) {
    throw new UnsafeUrlError("URLs with embedded credentials aren't supported.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new UnsafeUrlError("That address isn't reachable from MotionLens.");
  }
  let addresses: string[];
  if (isIP(host)) {
    addresses = [host];
  } else {
    try {
      addresses = (await lookup(host, { all: true })).map((a) => a.address);
    } catch {
      throw new UnsafeUrlError("That host couldn't be found.");
    }
  }
  if (addresses.length === 0 || addresses.some(ipIsPrivate)) {
    throw new UnsafeUrlError("That address isn't reachable from MotionLens.");
  }
  return url;
}

// fetch() that re-checks every redirect hop, so a public URL can't bounce us
// to an internal one.
export async function fetchPublic(raw: string, maxRedirects = 5): Promise<Response> {
  let current = raw;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const url = await assertPublicUrl(current);
    const res = await fetch(url, { redirect: "manual" });
    if (res.status < 300 || res.status >= 400) return res;
    const next = res.headers.get("location");
    if (!next) return res;
    current = new URL(next, url).toString();
  }
  throw new UnsafeUrlError("Too many redirects.");
}

// Read a response body up to `maxBytes`. Returns null when it is larger, so a
// huge (or endless) download can't exhaust the function's memory.
export async function readCapped(res: Response, maxBytes: number): Promise<Buffer | null> {
  const declared = Number(res.headers.get("content-length") || 0);
  if (declared > maxBytes) return null;
  if (!res.body) return Buffer.alloc(0);
  const chunks: Buffer[] = [];
  let total = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}
