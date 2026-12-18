// Known answers: real animation libraries play motion we wrote, and the measurement must read it back.
// Each fixture states what the library was told; the assertions check the measured row against that.
// Skipped where Chrome isn't installed.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { recordUrl } from "../lib/record-url";
import type { MeasuredMotion } from "../lib/engine/types";

const executablePath = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((p): p is string => !!p && existsSync(p));
const skip = !executablePath;

const LIBS: Record<string, string> = skip ? {} : {
  "/gsap.js": readFileSync("node_modules/gsap/dist/gsap.min.js", "utf8"),
  "/motion.js": readFileSync("node_modules/motion/dist/motion.js", "utf8"),
};
const PAGES: Record<string, string> = {
  "/gsap-tween": `<script src="/gsap.js"></script><div id="b" class="box"></div>
    <script>gsap.to("#b", { x: 300, duration: 0.8, ease: "power3.out", delay: 0.5 })</script>`,
  "/gsap-stagger": `<script src="/gsap.js"></script><p class="i">a</p><p class="i">b</p><p class="i">c</p>
    <script>gsap.from(".i", { opacity: 0, y: 20, duration: 0.5, stagger: 0.1, ease: "power2.out", delay: 0.4 })</script>`,
  "/gsap-timeline": `<script src="/gsap.js"></script><div id="a" class="box"></div><div id="b" class="box"></div>
    <script>gsap.timeline({ delay: 0.4 }).to("#a", { x: 200, duration: 0.4, ease: "power1.out" }).to("#b", { x: 200, duration: 0.6, ease: "power1.out" }, "+=0.2")</script>`,
  "/motion-tween": `<script src="/motion.js"></script><div id="b" class="box"></div>
    <script>Motion.animate("#b", { opacity: [0, 1], transform: ["translateY(40px)", "translateY(0px)"] }, { duration: 0.6, delay: 0.4, ease: [0.16, 1, 0.3, 1] })</script>`,
  "/motion-spring": `<script src="/motion.js"></script><div id="b" class="box"></div>
    <script>Motion.animate("#b", { x: 200 }, { type: "spring", stiffness: 200, damping: 20, delay: 0.4 })</script>`,
};

let origin = "";
const server = createServer((req, res) => {
  const lib = LIBS[req.url ?? ""];
  res.setHeader("content-type", lib ? "text/javascript" : "text/html");
  res.end(lib ?? `<!doctype html><style>body{margin:40px;font:20px sans-serif}.box{width:80px;height:80px;margin:8px;background:#24f}</style>${PAGES[req.url ?? ""] ?? ""}`);
});
before(async () => {
  if (skip) return;
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

const measure = async (path: string) =>
  (await recordUrl(origin + path, { seconds: 3, measureOnly: true, allowPrivate: true, browser: { executablePath: executablePath! } })).measured;
const row = (rows: MeasuredMotion[], property: string, el?: string) => {
  const r = rows.find((m) => m.property === property && (!el || m.element.includes(el)));
  assert.ok(r, `no ${property} row in: ${rows.map((m) => `${m.element} ${m.property}`).join(", ")}`);
  return r;
};
const near = (a: number, b: number, tol: number, what: string) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a}, expected ${b} ± ${tol}`);

test("GSAP tween: distance, duration and power3.out", { skip }, async () => {
  const r = row(await measure("/gsap-tween"), "translateX");
  assert.deepEqual([r.source, r.from, r.to], ["js-style", "0px", "300px"]);
  near(r.duration_ms, 800, 30, "duration");
  // power3.out is a quartic ease-out.
  assert.equal(r.easing, "≈ cubic-bezier(0.25, 1, 0.5, 1)");
});

test("GSAP stagger: three items, 100ms apart, from opacity 0 and 20px down", { skip }, async () => {
  const rows = await measure("/gsap-stagger");
  for (const [prop, from, to] of [["opacity", "0", "1"], ["translateY", "20px", "0px"]]) {
    const r = row(rows, prop);
    assert.deepEqual([r.from, r.to, r.count], [from, to, 3], prop);
    near(r.stagger_ms!, 100, 10, `${prop} stagger`);
    near(r.duration_ms, 500, 25, `${prop} duration`);
    // power2.out is a cubic ease-out.
    assert.equal(r.easing, "≈ cubic-bezier(0.33, 1, 0.68, 1)", prop);
  }
});

test("GSAP timeline: the second step starts 200ms after the first ends", { skip }, async () => {
  const rows = await measure("/gsap-timeline");
  const a = row(rows, "translateX", "#a");
  const b = row(rows, "translateX", "#b");
  near(a.duration_ms, 400, 25, "first duration");
  near(b.duration_ms, 600, 25, "second duration");
  near(b.start_ms - (a.start_ms + a.duration_ms), 200, 34, "gap");
  assert.equal(a.easing, "≈ cubic-bezier(0.5, 1, 0.89, 1)"); // power1.out: quadratic
});

test("Motion tween: read exactly from the Web Animations API", { skip }, async () => {
  const rows = await measure("/motion-tween");
  const r = row(rows, "opacity");
  assert.deepEqual([r.source, r.from, r.to, r.duration_ms, r.easing], ["web-animation", "0", "1", 600, "cubic-bezier(0.16, 1, 0.3, 1)"]);
  assert.equal(row(rows, "transform").to, "translateY(0px)");
});

test("Motion spring: lands on 200px and is named as overshooting", { skip }, async () => {
  const r = row(await measure("/motion-spring"), "translateX");
  assert.deepEqual([r.from, r.to], ["0px", "200px"]);
  // stiffness 200, damping 20 settles in about 0.6s, with a few percent of overshoot.
  near(r.duration_ms, 600, 80, "duration");
  assert.match(r.easing, /spring|1\.56/);
});
