import { createHash } from "node:crypto";

// Per server instance, so it slows abuse down rather than enforcing an exact quota.
const hits = new Map<string, number[]>();

export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) return false;
  hits.set(key, [...recent, now]);
  return true;
}

const DAY = 24 * 60 * 60_000;

/** The caller's address as Vercel reports it. */
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

/** Counts one hit against a daily limit shared by every server instance; null when the store can't answer. */
export type DailyStore = (key: string, limit: number) => Promise<boolean | null>;

/** Supabase-backed daily counter (migration 0012). Absent config or any error means "no answer". */
export const supabaseStore: DailyStore = async (key, limit) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return null;
  try {
    const { adminClient } = await import("./api-key");
    const { data, error } = await adminClient().rpc("rate_hit", { p_key: key, p_limit: limit });
    return error || typeof data !== "boolean" ? null : data;
  } catch {
    return null;
  }
};

/** Never store a raw address: the counters only need to tell two callers apart. */
function addressKey(req: Request): string {
  return createHash("sha256").update(`motionlens:${clientIp(req)}`).digest("hex").slice(0, 32);
}

/** No-login AI runs across the whole site per day: a ceiling on what a traffic spike can cost. */
export const guestRunsPerDay = () => Number(process.env.GUEST_RUNS_PER_DAY) || 400;

/**
 * Guests can make a new identity by clearing cookies, so the credit balance alone
 * can't stop someone draining the engine. This caps guest work per address per day
 * and, for AI runs, across the whole site. The counts live in the database so they
 * hold across server instances; if it can't answer, the per-instance memory
 * counter still applies. Signed-in users are not affected.
 */
export async function guestAllowed(
  req: Request,
  kind: "run" | "film",
  isGuest: boolean,
  now = Date.now(),
  store: DailyStore = supabaseStore,
): Promise<boolean> {
  if (!isGuest) return true;
  const key = `guest-${kind}:${addressKey(req)}`;
  const limit = kind === "run" ? 6 : 12;
  // The memory counter always runs, so a flaky store never removes the cap.
  const local = allow(key, limit, DAY, now);
  const shared = await store(key, limit);
  if (shared === false || (shared === null && !local)) return false;
  if (kind === "run") {
    const site = await store("guest-run:all", guestRunsPerDay());
    if (site === false) return false;
  }
  return true;
}

export const GUEST_LIMIT = "That's today's limit for runs without an account. Sign in to keep going. It's free.";
