import { r2Put } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MAX_BYTES = 16 * 1024;

// Drag-to-fix nudges: each one is a (model's box, true box) pair. Stored in R2 under the
// user's prefix, because a serverless filesystem is read-only and account deletion
// already clears that prefix.
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ ok: false }, { status: 401 });

  const raw = await req.text();
  if (raw.length > MAX_BYTES) return Response.json({ ok: false }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const at = new Date().toISOString();
  const key = `${user.id}/corrections/${at.replace(/[:.]/g, "-")}-${crypto.randomUUID().slice(0, 8)}.json`;
  const ok = await r2Put(key, Buffer.from(JSON.stringify({ correction: body, at })), "application/json").catch(() => false);
  return Response.json({ ok }, { status: ok ? 200 : 502 });
}
