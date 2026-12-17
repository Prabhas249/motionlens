// Which model answers, and what happens when it can't. Model names pick the provider:
//   gemini-4-hydrogen · claude-opus-5-5 · openai/<model> · openrouter/<vendor>/<model>
import { anthropic } from "./providers/anthropic";
import { google } from "./providers/google";
import { openaiCompatible } from "./providers/openai";
import type { Effort, Part, Provider } from "./providers/types";

export type Keys = { gemini?: string; anthropic?: string; openai?: string; openrouter?: string };
export const keysFromEnv = (): Keys => ({
  gemini: process.env.GEMINI_API_KEY || undefined,
  anthropic: process.env.ANTHROPIC_API_KEY || undefined,
  openai: process.env.OPENAI_API_KEY || undefined,
  openrouter: process.env.OPENROUTER_API_KEY || undefined,
});

const list = (v: string | undefined) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);

/** Tried in order; entries without a key are skipped. Override with MOTIONLENS_MODELS / _FAST_MODELS. */
export const MAIN_MODELS = list(process.env.MOTIONLENS_MODELS || "gemini-4-hydrogen,gemini-3.8-flash,claude-opus-5-5,gemini-3.5-flash-lite");
export const FAST_MODELS = list(process.env.MOTIONLENS_FAST_MODELS || "gemini-3.5-flash-lite,claude-haiku-5-5");

export function resolve(model: string, keys: Keys): { run: Provider; apiKey?: string; id: string } {
  if (model.startsWith("openrouter/")) {
    return { run: openaiCompatible("https://openrouter.ai/api/v1"), apiKey: keys.openrouter, id: model.slice("openrouter/".length) };
  }
  if (model.startsWith("openai/")) return { run: openaiCompatible(), apiKey: keys.openai, id: model.slice("openai/".length) };
  if (model.startsWith("claude-")) return { run: anthropic, apiKey: keys.anthropic, id: model };
  if (model.startsWith("gemini-")) return { run: google, apiKey: keys.gemini, id: model };
  throw new Error(`Unknown model "${model}". Use gemini-…, claude-…, openai/… or openrouter/…`);
}

// USD per 1M tokens [input, output], for the run's cost estimate. gemini-3.8-flash doubles on 2027-01-01.
const PRICES: Record<string, [number, number]> = {
  "gemini-3.5-flash-lite": [0.3, 2.5],
  "gemini-3.8-flash": [0.75, 3.75],
  "gemini-4-hydrogen": [1.5, 7.5],
  "gemini-4-neon": [3, 15],
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
};

export type Usage = {
  calls: number;
  retries: number;
  inTokens: number;
  outTokens: number;
  /** Excludes models with no listed price (see `models`). */
  usd: number;
  models: Record<string, number>;
};

/** retry: same model again · next: another model now, this one maybe later · spent: not again this run */
type Failure = "retry" | "next" | "spent" | "fatal";
export function classify(e: unknown): Failure {
  const err = e as { status?: number; name?: string; message?: string };
  const msg = String(err?.message ?? e);
  // A spent daily quota won't come back in seconds: move on instead of retrying.
  if (/per ?day|limit: 0|insufficient_quota|credit balance/i.test(msg)) return "spent";
  if (/Abort|Timeout/.test(err?.name ?? "") || /aborted|timed? ?out/i.test(msg)) return "next";
  if (err?.status === 401 || err?.status === 403 || err?.status === 404) return "spent";
  if (err?.status && [408, 409, 429, 500, 502, 503, 504, 529].includes(err.status)) return "retry";
  if (e instanceof SyntaxError || e instanceof TruncatedError) return "retry";
  if (/fetch failed|ECONNRESET|ETIMEDOUT|socket|Connection error/i.test(msg)) return "retry";
  return "fatal";
}

export class TruncatedError extends Error {
  constructor() {
    super("the answer was cut off");
  }
}

export type Ask = {
  models?: string[];
  effort?: Effort;
  maxOutputTokens?: number;
  /** Per attempt. An overloaded model can otherwise hang until the function is killed. */
  timeoutMs?: number;
  /** For the whole request, retries included. */
  budgetMs?: number;
};

const ROUNDS = 3;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function createClient(keys: Keys, mainModels = MAIN_MODELS, budgetMs = 240_000, retryDelayMs = 1000) {
  // Give up while the caller can still refund: the platform kills the function at 300s.
  const deadline = Date.now() + budgetMs;
  const spent = new Set<string>(); // no quota or no access: pointless to ask again
  const usage: Usage = { calls: 0, retries: 0, inTokens: 0, outTokens: 0, usd: 0, models: {} };

  async function request<T>(parts: Part[], ask: Ask, schema: object | undefined, read: (text: string) => T): Promise<T> {
    const chain = (ask.models ?? mainModels).map((m) => ({ model: m, ...resolve(m, keys) })).filter((m) => m.apiKey);
    if (!chain.length) throw new Error("no API key is set for any configured model");
    // Thinking counts against this cap, so a small one starves the answer.
    let budget = Math.max(ask.maxOutputTokens ?? 32_000, 4096);
    let last: unknown;
    const stopAt = Math.min(deadline, Date.now() + (ask.budgetMs ?? Infinity));
    for (let round = 0; round < ROUNDS; round++) {
      if (round > 0) {
        if (chain.every((m) => spent.has(m.model)) || stopAt - Date.now() < 30_000) break;
        await sleep(retryDelayMs * 5 * round);
      }
      for (const { model, run, apiKey, id } of chain) {
        if (spent.has(model)) continue;
        for (let attempt = 0; attempt < 2; attempt++) {
          const left = stopAt - Date.now();
          if (left < 2000) throw last ?? new Error("the analysis ran out of time — try a shorter clip");
          try {
            const reply = await run({
              model: id,
              apiKey: apiKey!,
              parts,
              schema,
              effort: ask.effort ?? "medium",
              maxOutputTokens: budget,
              signal: AbortSignal.timeout(Math.min(ask.timeoutMs ?? 80_000, left)),
            });
            const [pIn, pOut] = PRICES[model] ?? [0, 0];
            usage.calls++;
            usage.inTokens += reply.inTokens;
            usage.outTokens += reply.outTokens;
            usage.usd += (reply.inTokens * pIn + reply.outTokens * pOut) / 1e6;
            usage.models[model] = (usage.models[model] ?? 0) + 1;
            if (reply.truncated) {
              budget = Math.min(budget * 2, 64_000);
              throw new TruncatedError();
            }
            return read(reply.text);
          } catch (e) {
            last = e;
            const kind = classify(e);
            console.warn(`[engine] ${model} failed (${kind}): ${String((e as Error)?.message ?? e).slice(0, 200)}`);
            if (kind === "fatal") throw e;
            usage.retries++;
            if (kind === "spent") spent.add(model);
            if (kind !== "retry") break;
            if (attempt === 0) await sleep(retryDelayMs * (0.8 + Math.random() * 0.4));
          }
        }
      }
    }
    throw last ?? new Error("insufficient_quota: no configured model has quota left");
  }

  // Both throw on failure, so it is never mistaken for "nothing found".
  const askJson = <T>(parts: Part[], { schema, ...ask }: Ask & { schema: object }) =>
    request(parts, ask, schema, (text) => JSON.parse(text) as T);
  const askText = (parts: Part[], ask: Ask = {}) =>
    request(parts, ask, undefined, (text) => {
      if (!text.trim()) throw new TruncatedError();
      return text;
    });
  return { askJson, askText, usage };
}
