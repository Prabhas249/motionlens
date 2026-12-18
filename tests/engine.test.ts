import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { parseMeasured } from "../lib/engine/measured";
import { classify, createClient, resolve, TruncatedError } from "../lib/engine/models";
import { openaiCompatible } from "../lib/engine/providers/openai";
import { expandVideo, toJsonSchema } from "../lib/engine/providers/types";
import { BLUEPRINT_SCHEMA } from "../lib/engine/schemas";
import { denseTimes } from "../lib/engine/video";

test("parseMeasured caps and cleans what a client sends", () => {
  assert.deepEqual(parseMeasured("not json"), []);
  assert.deepEqual(parseMeasured("x".repeat(70_000)), []);
  const [m] = parseMeasured(JSON.stringify([{ element: "a".repeat(999), source: "evil", start_ms: "12.6" }]));
  assert.equal(m.element.length, 200);
  assert.equal(m.source, "js-style");
  assert.equal(m.start_ms, 13);
});

test("a spent daily quota moves on, a busy model is retried, a bad request stops", () => {
  assert.equal(classify({ status: 429, message: "Quota exceeded ... requests per day limit" }), "spent");
  assert.equal(classify({ status: 503, message: "high demand" }), "next");
  assert.equal(classify({ status: 429, message: "You exceeded your current quota, please check your plan" }), "spent");
  assert.equal(classify({ status: 404, message: "This model is no longer available to new users." }), "spent");
  assert.equal(classify({ status: 429, message: "slow down" }), "retry");
  assert.equal(classify({ status: 400, message: "bad schema" }), "fatal");
  assert.equal(classify(new TruncatedError()), "retry");
  assert.equal(classify(new DOMException("x", "TimeoutError")), "next");
});

test("model names pick the provider and its key", () => {
  const keys = { openrouter: "r", anthropic: "a" };
  assert.deepEqual([resolve("openrouter/x/y", keys).id, resolve("openrouter/x/y", keys).apiKey], ["x/y", "r"]);
  assert.equal(resolve("claude-opus-5-5", keys).apiKey, "a");
  assert.equal(resolve("gemini-4-hydrogen", keys).apiKey, undefined);
  assert.throws(() => resolve("mystery", keys), /Unknown model/);
});

test("schemas become strict JSON Schema at every level", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- walking an arbitrary schema
  const s = toJsonSchema(BLUEPRINT_SCHEMA) as any;
  const item = s.properties.motion.items;
  assert.equal(s.type, "object");
  assert.equal(item.additionalProperties, false);
  assert.deepEqual(item.required, Object.keys(item.properties));
  assert.ok(!JSON.stringify(s).includes("propertyOrdering"));
});

test("frames are sampled more densely inside bursts", () => {
  const times = denseTimes([{ kind: "BURST", t0: 2, t1: 3 }], 10, 60);
  const inside = times.filter((t) => t >= 2 && t <= 3).length;
  const outside = times.filter((t) => t >= 5 && t <= 6).length;
  assert.ok(times.length <= 68 && inside > outside * 4, `${inside} vs ${outside}`);
});

test("a video becomes labelled frames for models that can't watch one", async () => {
  const parts = await expandVideo([
    { type: "video", mimeType: "video/mp4", path: "", bytes: Buffer.alloc(0), fps: 8, frames: async () => [{ t: 0.25, data: Buffer.from("a") }] },
    { type: "text", text: "go" },
  ]);
  assert.deepEqual(parts.map((p) => p.type), ["text", "text", "image", "text"]);
  assert.equal((parts[1] as { text: string }).text, "250ms");
});

test("OpenAI-compatible calls send images and a strict schema, and read usage back", async () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- whatever the client sent
  let body: any;
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c)).on("end", () => {
      body = JSON.parse(raw);
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: '{"ok":true}' } }], usage: { prompt_tokens: 7, completion_tokens: 3 } }));
    });
  });
  await new Promise<void>((r) => server.listen(0, r));
  const { port } = server.address() as { port: number };
  const reply = await openaiCompatible(`http://127.0.0.1:${port}/v1`)({
    model: "vendor/model", apiKey: "k", effort: "low", maxOutputTokens: 4096, signal: AbortSignal.timeout(5000),
    schema: { type: "OBJECT", properties: { ok: { type: "BOOLEAN" } } },
    parts: [{ type: "image", mimeType: "image/jpeg", data: Buffer.from("a") }, { type: "text", text: "go" }],
  });
  server.close();
  assert.deepEqual(reply, { text: '{"ok":true}', truncated: false, inTokens: 7, outTokens: 3 });
  assert.equal(body.messages[0].content[0].image_url.url, "data:image/jpeg;base64,YQ==");
  assert.equal(body.response_format.json_schema.strict, true);
});

test("no key for any model is a clear error", async () => {
  await assert.rejects(createClient({}).askJson([], { schema: {} }), /no API key/);
});

test("a busy model is asked again, and one with no quota is not", async () => {
  const hits: Record<string, number> = {};
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c)).on("end", () => {
      const model = JSON.parse(raw).model as string;
      hits[model] = (hits[model] ?? 0) + 1;
      res.setHeader("content-type", "application/json");
      if (model === "broke") {
        res.statusCode = 429;
        return res.end(JSON.stringify({ error: { message: "insufficient_quota" } }));
      }
      if (hits.busy < 5) {
        res.statusCode = 503;
        return res.end(JSON.stringify({ error: { message: "high demand" } }));
      }
      res.end(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: '{"ok":true}' } }] }));
    });
  });
  await new Promise<void>((r) => server.listen(0, r));
  process.env.OPENAI_BASE_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}/v1`;
  try {
    const client = createClient({ openai: "k" }, ["openai/broke", "openai/busy"], 60_000, 1);
    assert.deepEqual(await client.askJson([{ type: "text", text: "go" }], { schema: { type: "OBJECT", properties: {} } }), { ok: true });
    await client.askText([{ type: "text", text: "again" }]);
    assert.ok(hits.broke <= 2, `asked the model with no quota ${hits.broke} times`); // 2 = the SDK's own retry
  } finally {
    delete process.env.OPENAI_BASE_URL;
    server.close();
  }
});

test("an overloaded model hands over to the next one at once", async () => {
  const order: string[] = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c)).on("end", () => {
      const model = JSON.parse(raw).model as string;
      order.push(model);
      res.setHeader("content-type", "application/json");
      if (model === "hot") {
        res.statusCode = 503;
        return res.end(JSON.stringify({ error: { message: "This model is currently experiencing high demand." } }));
      }
      res.end(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: '{"ok":true}' } }] }));
    });
  });
  await new Promise<void>((r) => server.listen(0, r));
  process.env.OPENAI_BASE_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}/v1`;
  try {
    const client = createClient({ openai: "k" }, ["openai/hot", "openai/cool"], 60_000, 1);
    assert.deepEqual(await client.askJson([{ type: "text", text: "go" }], { schema: { type: "OBJECT", properties: {} } }), { ok: true });
    assert.equal(order.filter((m) => m === "cool").length, 1);
    assert.ok(order.indexOf("cool") > 0 && order.filter((m) => m === "hot").length <= 3, order.join(","));
  } finally {
    delete process.env.OPENAI_BASE_URL;
    server.close();
  }
});

test("a model that hangs is hedged: the next one is asked too, and the first answer wins", async () => {
  const order: string[] = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c)).on("end", () => {
      const model = JSON.parse(raw).model as string;
      order.push(model);
      if (model === "stuck") return; // accepts the request, never answers
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: '{"ok":true}' } }] }));
    });
  });
  await new Promise<void>((r) => server.listen(0, r));
  process.env.OPENAI_BASE_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}/v1`;
  try {
    const client = createClient({ openai: "k" }, ["openai/stuck", "openai/quick"], 60_000, 1);
    const t0 = Date.now();
    const out = await client.askJson([{ type: "text", text: "go" }], { schema: { type: "OBJECT", properties: {} }, hedgeMs: 200, timeoutMs: 20_000 });
    assert.deepEqual(out, { ok: true });
    assert.ok(Date.now() - t0 < 5_000, `took ${Date.now() - t0}ms`);
    assert.deepEqual(order.slice(0, 2), ["stuck", "quick"]);
  } finally {
    delete process.env.OPENAI_BASE_URL;
    server.closeAllConnections();
    server.close();
  }
});

test("a model that hung once is asked last for the rest of the run", async () => {
  const order: string[] = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c)).on("end", () => {
      const model = JSON.parse(raw).model as string;
      order.push(model);
      if (model === "stuck") return;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: '{"ok":true}' } }] }));
    });
  });
  await new Promise<void>((r) => server.listen(0, r));
  process.env.OPENAI_BASE_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}/v1`;
  try {
    const client = createClient({ openai: "k" }, ["openai/stuck", "openai/quick"], 60_000, 1);
    const ask = { schema: { type: "OBJECT", properties: {} }, hedgeMs: 200, timeoutMs: 20_000 };
    await client.askJson([{ type: "text", text: "one" }], ask);
    const t0 = Date.now();
    await client.askJson([{ type: "text", text: "two" }], ask);
    assert.ok(Date.now() - t0 < 150, `second ask waited on the stuck model: ${Date.now() - t0}ms`);
    assert.deepEqual(order, ["stuck", "quick", "quick"]);
  } finally {
    delete process.env.OPENAI_BASE_URL;
    server.closeAllConnections();
    server.close();
  }
});

test("cancelling stops the request instead of walking the whole chain", async () => {
  let hits = 0;
  const server = createServer((req) => { hits++; req.resume(); }); // never answers
  await new Promise<void>((r) => server.listen(0, r));
  process.env.OPENAI_BASE_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}/v1`;
  try {
    const client = createClient({ openai: "k" }, ["openai/a", "openai/b", "openai/c"], 60_000, 1);
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 150);
    const t0 = Date.now();
    await assert.rejects(client.askText([{ type: "text", text: "go" }], { signal: ctrl.signal, hedgeMs: 10_000, timeoutMs: 20_000 }));
    assert.ok(Date.now() - t0 < 2_000, `took ${Date.now() - t0}ms`);
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(hits, 1);
  } finally {
    delete process.env.OPENAI_BASE_URL;
    server.closeAllConnections();
    server.close();
  }
});
