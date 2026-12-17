import Anthropic from "@anthropic-ai/sdk";
import { expandVideo, toJsonSchema, type Provider } from "./types";

type ImageType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

export const anthropic: Provider = async (req) => {
  const client = new Anthropic({ apiKey: req.apiKey, maxRetries: 1 });
  const parts = await expandVideo(req.parts);
  const message = await client.beta.messages
    .stream(
      {
        model: req.model,
        max_tokens: req.maxOutputTokens,
        // If a safety classifier declines a clip, the API re-runs it on another Claude model.
        // Haiku has no such fallback.
        ...(req.model.startsWith("claude-haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
        output_config: {
          effort: req.effort,
          ...(req.schema && { format: { type: "json_schema" as const, schema: toJsonSchema(req.schema) } }),
        },
        messages: [
          {
            role: "user",
            content: parts.map((p) =>
              p.type === "text"
                ? { type: "text" as const, text: p.text }
                : {
                    type: "image" as const,
                    source: { type: "base64" as const, media_type: p.mimeType as ImageType, data: p.data.toString("base64") },
                  },
            ),
          },
        ],
      },
      { signal: req.signal },
    )
    .finalMessage();
  if (message.stop_reason === "refusal") throw new Error("the model declined to analyze this clip");
  return {
    text: message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""),
    truncated: message.stop_reason === "max_tokens",
    inTokens: message.usage.input_tokens,
    outTokens: message.usage.output_tokens,
  };
};
