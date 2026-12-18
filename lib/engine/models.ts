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

/**
 * Tried in order; entries without a key are skipped. Override with MOTIONLENS_MODELS / _FAST_MODELS.
 * Every Gemini entry works on the free tier, and each has its own capacity, so when Google is under
 * high demand the run walks down the list instead of failing (checked 18 Dec 2026: the 4-series
 * except hydrogen and all pro models have no free quota on our key, so they are left out).
 */
export const MAIN_MODELS = list(
  process.env.MOTIONLENS_MODELS ||
    "gemini-4-hydrogen,gemini-3.8-flash,gemini-3-flash-preview,gemini-3.6-flash,claude-opus-5-5,gemini-3.5-flash-lite,gemini-3.1-flash-lite",
);
export const FAST_MODELS = list(
  process.env.MOTIONLENS_FAST_MODELS || "gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3-flash-preview,claude-haiku-5-5",
);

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
  /** Every model attempt, in order: "model 23.4s ok" or "model 41.0s next". */
  attempts: string[];
  /** Wall time per pipeline step, ms. */
  steps: Record<string, number>;
};

/** retry: same model again · next: another model now, this one maybe later · spent: not again this run */
type Failure = "retry" | "next" | "spent" | "fatal";
export function classify(e: unknown): Failure {
  const err = e as { status?: number; name?: string; message?: string };
  const msg = String(err?.message ?? e);
  // A spent daily quota won't come back in seconds: move on instead of retrying.
  if (/per ?day|limit: 0|insufficient_quota|exceeded your current quota|credit balance|no longer available/i.test(msg)) return "spent";
  if (/Abort|Timeout/.test(err?.name ?? "") || /aborted|timed? ?out/i.test(msg)) return "next";
  if (err?.status === 401 || err?.status === 403 || err?.status === 404) return "spent";
  // An overloaded model stays overloaded for minutes: ask the next one now, not this one again.
  if (err?.status === 503 || /high demand|overloaded|"UNAVAILABLE"/i.test(msg)) return "next";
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
  /** How long one model gets before the next is asked as well. */
  hedgeMs?: number;
  /** Stops every attempt, e.g. when the person who asked has gone. */
  signal?: AbortSignal;
};

const ROUNDS = 3;
/** How long a model gets before the next one is asked too. */
const HEDGE_MS = 35_000;
const MAX_IN_FLIGHT = 3;

export function createClient(keys: Keys, mainModels = MAIN_MODELS, budgetMs = 240_000, retryDelayMs = 1000) {
  // Give up while the caller can still refund: the platform kills the function at 300s.
  const deadline = Date.now() + budgetMs;
  const spent = new Set<string>(); // no quota or no access: pointless to ask again
  const slow = new Set<string>(); // timed out, or hung until another model answered, once this run
  const usage: Usage = { calls: 0, retries: 0, inTokens: 0, outTokens: 0, usd: 0, models: {}, attempts: [], steps: {} };

  async function request<T>(parts: Part[], ask: Ask, schema: object | undefined, read: (text: string) => T): Promise<T> {
    const chain = (ask.models ?? mainModels).map((m) => ({ model: m, ...resolve(m, keys) })).filter((m) => m.apiKey);
    if (!chain.length) throw new Error("no API key is set for any configured model");
    // Thinking counts against this cap, so a small one starves the answer.
    let budget = Math.max(ask.maxOutputTokens ?? 32_000, 4096);
    let last: unknown;
    const stopAt = Math.min(deadline, Date.now() + (ask.budgetMs ?? Infinity));
    const hedgeMs = ask.hedgeMs ?? HEDGE_MS;

    // The chain, then the chain again for later rounds. A model is skipped when it has no quota, and in
    // later rounds when it already timed out this run and anything else is still worth asking.
    type Link = (typeof chain)[number];
    const queue: { link: Link; round: number }[] = [];
    for (let round = 0; round < ROUNDS; round++) for (const link of chain) queue.push({ link, round });
    const tries: Record<string, number> = {};

    // Hedged: when a model hasn't answered after `hedgeMs`, the next one starts too, and the first good
    // answer wins. Under high demand a model can accept a request and then never reply; waiting on each
    // in turn spends the whole budget on two or three of them.
    const won = new AbortController();
    return new Promise<T>((resolveAnswer, rejectAnswer) => {
      let inFlight = 0;
      let settled = false;
      let hedge: ReturnType<typeof setTimeout> | undefined;
      const running = new Map<symbol, { model: string; began: number }>();
      const finish = (done: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(hedge);
        // Still silent past the hedge when another answered: it hung. A model that hung tends to hang again.
        for (const r of running.values()) if (Date.now() - r.began >= hedgeMs) slow.add(r.model);
        won.abort();
        done();
      };
      const giveUp = () => finish(() => rejectAnswer(last ?? new Error("insufficient_quota: no configured model has quota left")));

      const pick = (): { link: Link; round: number } | undefined => {
        while (queue.length) {
          const item = queue.shift()!;
          const { model } = item.link;
          if (spent.has(model)) continue;
          if (item.round > 0 && stopAt - Date.now() < 30_000) return undefined;
          // A model that hung once this run tends to hang again: ask it only when nothing else is left.
          const others = queue.some((q) => !spent.has(q.link.model) && !slow.has(q.link.model));
          if (slow.has(model) && others) continue;
          return item;
        }
        return undefined;
      };

      const launchNext = (delayMs = 0): boolean => {
        const item = pick();
        if (!item) return false;
        if (delayMs) setTimeout(() => !settled && launch(item.link), delayMs);
        else launch(item.link);
        return true;
      };

      const armHedge = () => {
        clearTimeout(hedge);
        hedge = setTimeout(() => {
          if (settled || inFlight >= MAX_IN_FLIGHT) return;
          if (launchNext()) armHedge();
        }, hedgeMs);
      };

      const launch = ({ model, run, apiKey, id }: Link) => {
        const left = stopAt - Date.now();
        if (left < 2000) {
          if (!inFlight) finish(() => rejectAnswer(last ?? new Error("the analysis ran out of time — try a shorter clip")));
          return;
        }
        inFlight++;
        armHedge();
        const began = Date.now();
        const self = Symbol(model);
        running.set(self, { model, began });
        const note = (how: string) => {
          running.delete(self);
          usage.attempts.push(`${model} ${((Date.now() - began) / 1000).toFixed(1)}s ${how}`);
        };
        run({
          model: id,
          apiKey: apiKey!,
          parts,
          schema,
          effort: ask.effort ?? "medium",
          maxOutputTokens: budget,
          signal: AbortSignal.any([won.signal, AbortSignal.timeout(Math.min(ask.timeoutMs ?? 80_000, left))]), // `won` also fires on ask.signal
        })
          .then((reply) => {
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
            running.delete(self);
            const answer = read(reply.text);
            note(settled ? "late" : "ok");
            inFlight--;
            finish(() => resolveAnswer(answer));
          })
          .catch((e) => {
            inFlight--;
            note(settled ? "cancelled" : e instanceof TruncatedError ? "truncated" : classify(e));
            if (settled) return; // a slower attempt, cancelled because another won
            last = e;
            const kind = classify(e);
            console.warn(`[engine] ${model} failed (${kind}): ${String((e as Error)?.message ?? e).slice(0, 200)}`);
            if (kind === "fatal") return finish(() => rejectAnswer(e));
            usage.retries++;
            if (kind === "spent") spent.add(model);
            if (kind === "next" && /Abort|Timeout/.test((e as Error)?.name ?? "")) slow.add(model);
            // Ask the same model once more after a short pause, but only once per model per request.
            if (kind === "retry" && (tries[model] = (tries[model] ?? 0) + 1) < 2) {
              queue.unshift({ link: { model, run, apiKey, id }, round: 0 });
              return void launchNext(retryDelayMs * (0.8 + Math.random() * 0.4));
            }
            if (!launchNext(inFlight ? 0 : retryDelayMs) && !inFlight) giveUp();
          });
      };

      if (ask.signal?.aborted) return giveUp();
      ask.signal?.addEventListener("abort", () => finish(() => rejectAnswer(ask.signal!.reason ?? new DOMException("cancelled", "AbortError"))), { once: true });
      if (!launchNext()) giveUp();
    });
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
