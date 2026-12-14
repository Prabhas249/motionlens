import { access } from "node:fs/promises";
import { FFMPEG } from "@/lib/ffmpeg";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Uptime probe. The engine's heavy dependencies (the sharp native module and the
// bundled ffmpeg binary) are the two things that can break on a serverless
// runtime without breaking the build, so this reports whether they actually
// load where the code runs. Details go to the server log; the response stays
// deliberately small.
export async function GET() {
  const checks: Record<string, "ok" | "unavailable"> = {};
  let reason = "";

  try {
    const sharp = (await import("sharp")).default;
    await sharp({ create: { width: 1, height: 1, channels: 3, background: "#000" } })
      .jpeg()
      .toBuffer();
    checks.sharp = "ok";
  } catch (e) {
    checks.sharp = "unavailable";
    // Truncated and package-level only: this is the one line that tells a
    // maintainer whether the native binary is missing or failing to load.
    reason = String((e as Error)?.message ?? e).split("\n")[0].slice(0, 160);
    console.error("health: sharp failed to load", e);
  }

  try {
    await access(FFMPEG);
    checks.ffmpeg = "ok";
  } catch (e) {
    checks.ffmpeg = "unavailable";
    console.error("health: ffmpeg binary missing at", FFMPEG, e);
  }

  const ok = Object.values(checks).every((v) => v === "ok");
  return Response.json(
    {
      ok,
      ...checks,
      ...(reason ? { reason } : {}),
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
    },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
