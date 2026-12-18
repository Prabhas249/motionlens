// Films real pages in a real browser. Skipped where Chrome isn't installed.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { test } from "node:test";
import { recordUrl, type RecordOptions } from "../lib/record-url";

const executablePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const chrome = existsSync(executablePath);
const record = (url: string, opts: Omit<RecordOptions, "browser">) => recordUrl(url, { ...opts, browser: { executablePath } });
const page = (html: string) => `data:text/html,${encodeURIComponent(`<!doctype html><body style="margin:40px;font:20px sans-serif">${html}`)}`;
const near = (a: number, b: number, tol: number, what: string) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);

test("reads exact CSS timings, easing and stagger", { skip: !chrome }, async () => {
  const { video, measured } = await record(
    page(`<style>@keyframes up{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
      .card{width:200px;height:80px;background:#24f;margin:10px;animation:up 640ms cubic-bezier(.16,1,.3,1) both}</style>
      <h1>Hi</h1>${[0, 1, 2].map((i) => `<div class="card" style="animation-delay:${600 + i * 90}ms">c${i}</div>`).join("")}`),
    { seconds: 3 },
  );
  assert.ok(video.length > 1000);
  const row = measured.find((m) => m.property === "opacity")!;
  assert.deepEqual([row.duration_ms, row.count, row.stagger_ms], [640, 3, 90]);
  assert.equal(row.easing, "cubic-bezier(0.16, 1, 0.3, 1)");
  // Counted from the first paint, which a slow machine reaches after the page's own clock has started.
  assert.ok(row.start_ms > 0 && row.start_ms < 720, `start: ${row.start_ms}`);
});

test("reads motion that a script writes frame by frame", { skip: !chrome }, async () => {
  const { measured } = await record(
    page(`<div id="b" style="width:80px;height:80px;background:red">x</div><script>
      const t0=performance.now()+700;(function f(n){const p=Math.min(1,Math.max(0,(n-t0)/800));
      if(n>=t0)b.style.transform='translateX('+300*(1-Math.pow(1-p,3))+'px)';if(p<1)requestAnimationFrame(f)})(t0-700)</script>`),
    { seconds: 3 },
  );
  const row = measured.find((m) => m.property === "translateX")!;
  assert.equal(row.source, "js-style");
  near(row.duration_ms, 800, 60, "duration");
  assert.match(row.to, /^300px$/);
  assert.match(row.easing, /0\.33, 1, 0\.68, 1/);
});

test("hovers the element it is told to", { skip: !chrome }, async () => {
  const { measured } = await record(
    page(`<style>button{padding:20px;transition:transform 250ms ease-out}button:hover{transform:scale(1.2)}</style><button id="go">Go</button>`),
    { seconds: 3, interaction: "hover", selector: "#go" },
  );
  const row = measured.find((m) => m.source === "css-transition")!;
  assert.deepEqual([row.property, row.duration_ms, row.easing], ["transform", 250, "ease-out"]);
  near(row.start_ms, 300, 200, "start");
});

test("a page that tampers with the recorder still gets filmed", { skip: !chrome }, async () => {
  const { video, measured } = await record(
    page(`<style>@keyframes s{to{transform:translateX(300px)}}i{display:block;width:50px;height:50px;background:red;animation:s 1s infinite}</style>hi<i></i>
      <script>window.__motionlens=()=>({origin:"x",animations:[null],tracks:7})</script>`),
    { seconds: 3 },
  );
  assert.ok(video.length > 1000);
  assert.deepEqual(measured, []);
});

test("localhost is filmed only when the caller allows it", { skip: !chrome }, async () => {
  const server = createServer((_, res) => {
    res.setHeader("content-type", "text/html");
    res.end("<style>@keyframes a{to{transform:translateX(200px)}}p{width:60px;animation:a 500ms linear both}</style><p>hello</p>");
  });
  await new Promise<void>((r) => server.listen(0, r));
  const url = `http://localhost:${(server.address() as { port: number }).port}/`;
  try {
    await assert.rejects(record(url, { seconds: 3 }));
    const { measured, final } = await record(url, { seconds: 3, allowPrivate: true });
    assert.equal(measured[0].duration_ms, 500);
    assert.ok(final && final.length > 1000);
  } finally {
    server.close();
  }
});

test("reads a custom property a script animates, with its unit", { skip: !chrome }, async () => {
  const { measured } = await record(
    page(`<div id="b" style="width:80px;height:80px;background:red;transform:translateX(var(--x))">x</div><script>
      const t0=performance.now()+700;(function f(n){const p=Math.min(1,Math.max(0,(n-t0)/800));
      if(n>=t0)b.style.setProperty('--x',(240*(1-Math.pow(1-p,3))).toFixed(2)+'px');if(p<1)requestAnimationFrame(f)})(t0-700)</script>`),
    { seconds: 3 },
  );
  const row = measured.find((m) => m.property === "--x")!;
  assert.ok(row, JSON.stringify(measured.map((m) => m.property)));
  assert.equal(row.source, "js-style");
  near(row.duration_ms, 800, 60, "duration");
  assert.match(row.to, /^240px$/);
});

test("counts animations that never played while filmed", { skip: !chrome }, async () => {
  const { waiting } = await record(
    page(`<style>@keyframes up{from{opacity:0}to{opacity:1}}.wait{animation:up 1s paused}</style><p class="wait">a</p><p class="wait">b</p><p style="animation:up 300ms">c</p>`),
    { seconds: 3 },
  );
  assert.equal(waiting, 2);
});

test("catches an entrance where the whole page fades in from nothing", { skip: !chrome }, async () => {
  const { measured, video } = await record(
    page(`<style>@keyframes up{from{opacity:0}to{opacity:1}}p{animation:up 640ms ease-out both}</style><p>one</p><p style="animation-delay:90ms">two</p>`),
    { seconds: 3 },
  );
  assert.deepEqual([measured[0]?.duration_ms, measured[0]?.stagger_ms], [640, 90]);
  assert.ok(video.length > 1000);
});

test("frames stamped on another clock are moved onto the wall clock, gaps kept", async () => {
  const { toWallClock } = await import("../lib/record-url");
  const now = 1_766_000_000; // wall-clock seconds
  // Linux Chromium: seconds since boot, arriving ~20ms after each frame is drawn
  const frames = [0, 0.016, 0.05, 0.4].map((d) => ({ ts: 5000 + d, got: now + d + 0.02 }));
  toWallClock(frames);
  assert.ok(Math.abs(frames[0].ts - now) < 0.03, String(frames[0].ts - now));
  assert.equal(+(frames[3].ts - frames[2].ts).toFixed(3), 0.35);
  // no stamps at all: use arrival time
  const bare = [{ ts: 0, got: now }, { ts: 0, got: now + 0.1 }];
  toWallClock(bare);
  assert.deepEqual(bare.map((f) => f.ts), [now, now + 0.1]);
  // already wall clock (desktop Chrome): left exactly as stamped
  const good = [{ ts: now, got: now + 0.02 }];
  toWallClock(good);
  assert.equal(good[0].ts, now);
});
