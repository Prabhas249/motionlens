import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { allow, clientIp } from "@/lib/rate-limit";

/**
 * Runs without an account. A visitor who is not signed in gets a random id in a
 * signed, http-only cookie. Their clips live under that id, their runs spend no
 * credits, and the results are kept in their own browser, not in our database.
 * The per-address daily caps in lib/rate-limit are what stop abuse.
 */
const COOKIE = "ml_guest";
const ID = /^g_[0-9a-f-]{36}$/;

function secret(): string {
  return process.env.GUEST_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
}

function sign(id: string): string {
  return createHmac("sha256", `ml-guest:${secret()}`).update(id).digest("base64url");
}

function valid(raw: string | undefined): string | null {
  if (!raw) return null;
  const [id, sig] = raw.split(".");
  if (!id || !sig || !ID.test(id)) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(id));
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}

/** The visitor's guest id. With `create`, a new one is issued when there is none. */
export async function browserGuest(create = false): Promise<string | null> {
  if (!secret()) return null;
  const jar = await cookies();
  const id = valid(jar.get(COOKIE)?.value);
  if (id || !create) return id;
  const fresh = `g_${randomUUID()}`;
  jar.set(COOKIE, `${fresh}.${sign(fresh)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return fresh;
}

export function isBrowserGuest(uid: string | null | undefined): boolean {
  return !!uid && uid.startsWith("g_");
}

const HOUR = 60 * 60_000;

/** Extra model calls (code export, chat) for visitors without an account, per address. */
export function guestExtraAllowed(req: Request, kind: "code" | "chat"): boolean {
  return allow(`guest-${kind}:${clientIp(req)}`, kind === "code" ? 20 : 30, HOUR);
}
