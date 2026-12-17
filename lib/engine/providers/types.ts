/** Provider-neutral request. Each provider file translates this to its own API and nothing more. */
export type Part =
  | { type: "text"; text: string }
  | { type: "image"; mimeType: string; data: Buffer }
  | { type: "video"; mimeType: string; path: string; bytes: Buffer; fps: number; frames: () => Promise<VideoFrame[]> };
export type VideoFrame = { t: number; data: Buffer };

export type Effort = "low" | "medium" | "high";
export type Request = {
  model: string;
  apiKey: string;
  parts: Part[];
  /** Omit for plain text. */
  schema?: object;
  effort: Effort;
  maxOutputTokens: number;
  signal: AbortSignal;
};
export type Reply = { text: string; truncated: boolean; inTokens: number; outTokens: number };
export type Provider = (req: Request) => Promise<Reply>;

/** For models that can't take video: the same clip as timestamped stills. */
export async function expandVideo(parts: Part[]): Promise<Exclude<Part, { type: "video" }>[]> {
  const out: Exclude<Part, { type: "video" }>[] = [];
  for (const p of parts) {
    if (p.type !== "video") {
      out.push(p);
      continue;
    }
    const frames = await p.frames();
    out.push({
      type: "text",
      text: `THE VIDEO, as ${frames.length} frames in order, each labelled with its time. Sampling is denser where more moves, so read timing from the labels, never from the frame count.`,
    });
    for (const f of frames) {
      out.push({ type: "text", text: `${Math.round(f.t * 1000)}ms` }, { type: "image", mimeType: "image/jpeg", data: f.data });
    }
  }
  return out;
}

/** Gemini-style schema -> strict JSON Schema (every key required, nothing extra). */
export function toJsonSchema(s: unknown): Record<string, unknown> {
  const { type, properties, items, enum: values } = s as {
    type: string; properties?: Record<string, unknown>; items?: unknown; enum?: string[];
  };
  const out: Record<string, unknown> = { type: type.toLowerCase() };
  if (values) out.enum = values;
  if (items) out.items = toJsonSchema(items);
  if (properties) {
    out.properties = Object.fromEntries(Object.entries(properties).map(([k, v]) => [k, toJsonSchema(v)]));
    out.required = Object.keys(properties);
    out.additionalProperties = false;
  }
  return out;
}
