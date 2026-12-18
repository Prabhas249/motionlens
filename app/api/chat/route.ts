import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { streamText, convertToModelMessages, type UIMessage } from "ai";
import { FAST_MODELS, MAIN_MODELS } from "@/lib/engine/models";
import { allow } from "@/lib/rate-limit";
import { browserGuest, guestExtraAllowed } from "@/lib/browser-guest";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

// Reuse the existing Gemini key (GEMINI_API_KEY) — @ai-sdk/google defaults to GOOGLE_GENERATIVE_AI_API_KEY,
// so we pass it explicitly to avoid duplicating the env var.
const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });

// Chat streams through the AI SDK. It walks the engine's Gemini models, fast ones first, so one model
// under high demand doesn't take the chat down with it.
const CHAT_MODELS = [
  ...new Set(["gemini-3-flash-preview", "gemini-3.5-flash-lite", ...FAST_MODELS, ...MAIN_MODELS].filter((m) => m.startsWith("gemini-"))),
];

export async function POST(req: Request) {
  // Signed-in users only — otherwise this is an open proxy to our model key.
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const uid = user?.id ?? (await browserGuest());
  if (!uid) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (!user && !guestExtraAllowed(req, "chat")) {
    return Response.json({ error: "Too many messages. Try again in an hour." }, { status: 429 });
  }
  if (!allow(`chat:${uid}`, 60, 60 * 60_000)) {
    return Response.json({ error: "Too many messages. Try again in an hour." }, { status: 429 });
  }

  const { messages, blueprint }: { messages: UIMessage[]; blueprint?: unknown } = await req.json();

  const system =
    `You are the MotionLens Copilot — an expert motion designer + frontend implementer. You help developers ` +
    `recreate UI animations from a "Motion Blueprint" (a structured spec MotionLens extracted from a video). ` +
    `Be concise and practical: explain the motion, give exact durations / easing / stagger, and produce ` +
    `framework code (Framer Motion, CSS, GSAP, SwiftUI, Reanimated) when asked. The Blueprint's timings and ` +
    `easing are the SOURCE OF TRUTH — never invent values that contradict it; if something isn't in the ` +
    `Blueprint, say it's an estimate.` +
    (blueprint
      ? `\n\nThe user's current Motion Blueprint (JSON):\n${JSON.stringify(blueprint)}`
      : `\n\nNo Blueprint is loaded yet. If the user asks about a specific animation, tell them to analyze a clip first.`);

  const modelMessages = await convertToModelMessages(messages);
  for (const model of CHAT_MODELS) {
    const result = streamText({ model: google(model), system, messages: modelMessages, maxRetries: 0 });
    // Peek at the first part of a copy of the stream: an overloaded model fails before it says anything.
    const reader = result.fullStream.getReader();
    let failed = false;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value.type === "error") failed = true;
      if (value.type === "error" || value.type === "text-delta" || value.type === "finish") break;
    }
    reader.cancel().catch(() => {});
    if (failed) {
      console.warn(`[chat] ${model} failed, trying the next model`);
      continue;
    }
    return result.toUIMessageStreamResponse();
  }
  return Response.json({ error: "The AI models are overloaded right now. Try again in a few minutes." }, { status: 503 });
}
