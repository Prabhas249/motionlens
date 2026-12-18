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

/**
 * Guests (anonymous sessions) can make a new account by clearing cookies, so the
 * credit balance alone can't stop someone draining the engine. This caps guest
 * work per address per day, on top of credits. Signed-in users are not affected.
 */
export function guestAllowed(req: Request, kind: "run" | "film", isGuest: boolean, now = Date.now()): boolean {
  if (!isGuest) return true;
  return allow(`guest-${kind}:${clientIp(req)}`, kind === "run" ? 6 : 12, DAY, now);
}

export const GUEST_LIMIT = "That's today's limit for runs without an account. Sign in to keep going. It's free.";
