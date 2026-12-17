import { GoogleGenAI, ThinkingLevel, type Part as GPart } from "@google/genai";
import type { Part, Provider } from "./types";

const INLINE_LIMIT = 12 * 1024 * 1024;
const LEVEL = { low: ThinkingLevel.LOW, medium: ThinkingLevel.MEDIUM, high: ThinkingLevel.HIGH };

export const google: Provider = async (req) => {
  const ai = new GoogleGenAI({ apiKey: req.apiKey });

  const convert = async (p: Part): Promise<GPart> => {
    if (p.type === "text") return { text: p.text };
    if (p.type === "image") return { inlineData: { mimeType: p.mimeType, data: p.data.toString("base64") } };
    // Small clips go inline: no upload, no polling. Gemini samples at 1fps unless told otherwise.
    if (p.bytes.byteLength <= INLINE_LIMIT) {
      return { inlineData: { mimeType: p.mimeType, data: p.bytes.toString("base64") }, videoMetadata: { fps: p.fps } };
    }
    let file = await ai.files.upload({ file: p.path, config: { mimeType: p.mimeType } });
    while (file.state === "PROCESSING") {
      req.signal.throwIfAborted();
      await new Promise((r) => setTimeout(r, 1000));
      file = await ai.files.get({ name: file.name! });
    }
    if (file.state === "FAILED") throw new Error("couldn't process this video — try a shorter or smaller clip");
    return { fileData: { fileUri: file.uri!, mimeType: file.mimeType! }, videoMetadata: { fps: p.fps } };
  };

  const res = await ai.models.generateContent({
    model: req.model,
    contents: [{ role: "user", parts: await Promise.all(req.parts.map(convert)) }],
    config: {
      abortSignal: req.signal,
      maxOutputTokens: req.maxOutputTokens,
      ...(req.schema && { responseMimeType: "application/json", responseSchema: req.schema }),
      thinkingConfig: { thinkingLevel: LEVEL[req.effort] },
    },
  });
  const u = res.usageMetadata;
  return {
    text: res.text ?? "",
    truncated: res.candidates?.[0]?.finishReason === "MAX_TOKENS",
    inTokens: u?.promptTokenCount ?? 0,
    outTokens: (u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0),
  };
};
