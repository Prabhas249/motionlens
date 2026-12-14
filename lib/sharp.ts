import type sharpType from "sharp";

// sharp loads a platform-specific native binary through an optional dependency
// (@img/sharp-<platform>). If that binary is missing from a serverless bundle,
// importing sharp at module scope throws while the route is being evaluated —
// which takes down the WHOLE endpoint, not just the image work: every request
// becomes an opaque 500 and even the auth checks never run.
//
// So it is imported on demand. A missing binary now fails one image step, and
// the engine can still answer with a JSON error instead of a dead route.
let cached: typeof sharpType | null = null;

export async function getSharp(): Promise<typeof sharpType> {
  if (cached) return cached;
  cached = (await import("sharp")).default;
  return cached;
}
