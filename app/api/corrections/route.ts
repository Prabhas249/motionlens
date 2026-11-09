import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MAX_BYTES = 16 * 1024;

// Captures the user's drag-to-fix nudges on annotations. Every correction = a (seed box → true box)
// pair, appended to data/corrections.jsonl. This is the compounding dataset moat: the engine is a
// commodity, the corrections are not.
//
// Signed-in users only, and small bodies only: this appends to disk, so an open
// endpoint would let anyone fill it with arbitrary data.
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ ok: false }, { status: 401 });

  try {
    const raw = await req.text();
    if (raw.length > MAX_BYTES) return Response.json({ ok: false }, { status: 413 });
    const body = JSON.parse(raw);
    const dir = join(process.cwd(), "data");
    await mkdir(dir, { recursive: true });
    const line = JSON.stringify({ ...body, user: user.id, at: new Date().toISOString() }) + "\n";
    await appendFile(join(dir, "corrections.jsonl"), line, "utf8");
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
