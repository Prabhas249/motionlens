import { getProfile } from "@/lib/profile";
import { userIdFromApiKey } from "@/lib/api-key";
import { presignPut } from "@/lib/r2";
import { browserGuest, isBrowserGuest } from "@/lib/browser-guest";
import { guestAllowed, GUEST_LIMIT } from "@/lib/rate-limit";

export const runtime = "nodejs";

// Hands a caller a presigned URL to upload the raw clip straight to R2
// (no Vercel body limit, no Supabase 50MB cap). Returns the object key too.
//
// Two auth models, same as /api/analyze: the dashboard carries a session
// cookie, and programmatic callers (the MCP package) send a scoped API key.
// Either way the key is minted under the caller's own uid, so a key can never
// stage a clip into someone else's folder.
export async function POST(req: Request) {
  const profile = await getProfile();
  const userId = profile?.userId ?? (await userIdFromApiKey(req)) ?? (await browserGuest(true));
  if (!userId) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (!(await guestAllowed(req, "film", !!profile?.guest || isBrowserGuest(userId)))) {
    return Response.json({ error: GUEST_LIMIT }, { status: 429 });
  }

  let body: { name?: string };
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const ext = (body.name?.match(/\.([a-zA-Z0-9]+)$/)?.[1] || "mp4").toLowerCase();
  const rand = Math.random().toString(36).slice(2, 10);
  const key = `${userId}/raw/${Date.now()}-${rand}.${ext}`;
  const url = await presignPut(key, 900); // 15 min window to upload
  return Response.json({ url, key });
}
