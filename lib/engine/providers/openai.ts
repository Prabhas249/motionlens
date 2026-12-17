import OpenAI from "openai";
import { expandVideo, toJsonSchema, type Provider } from "./types";

/** OpenAI itself, or anything that speaks its chat API (OpenRouter, a local server). */
export const openaiCompatible =
  (baseURL?: string): Provider =>
  async (req) => {
    const client = new OpenAI({ apiKey: req.apiKey, baseURL, maxRetries: 1 });
    const parts = await expandVideo(req.parts);
    const res = await client.chat.completions.create(
      {
        model: req.model,
        max_completion_tokens: req.maxOutputTokens,
        ...(req.schema && {
          response_format: {
            type: "json_schema" as const,
            json_schema: { name: "result", strict: true, schema: toJsonSchema(req.schema) },
          },
        }),
        messages: [
          {
            role: "user",
            content: parts.map((p) =>
              p.type === "text"
                ? { type: "text" as const, text: p.text }
                : { type: "image_url" as const, image_url: { url: `data:${p.mimeType};base64,${p.data.toString("base64")}` } },
            ),
          },
        ],
      },
      { signal: req.signal },
    );
    const choice = res.choices[0];
    if (choice?.message.refusal) throw new Error("the model declined to analyze this clip");
    return {
      text: choice?.message.content ?? "",
      truncated: choice?.finish_reason === "length",
      inTokens: res.usage?.prompt_tokens ?? 0,
      outTokens: res.usage?.completion_tokens ?? 0,
    };
  };
