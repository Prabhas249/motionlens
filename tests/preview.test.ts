import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import puppeteer, { type Browser } from "puppeteer-core";
import { buildPreview } from "../lib/preview";

const executablePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const skip = !existsSync(executablePath) || !existsSync("public/preview/libraries.js");

let browser: Browser;
let origin = "";
const server = createServer((req, res) => {
  const file = `public${req.url}`;
  const script = req.url?.startsWith("/preview/") && existsSync(file);
  res.setHeader("content-type", script ? "text/javascript" : "text/html");
  if (!script) res.setHeader("set-cookie", "session=secret");
  res.end(script ? readFileSync(file) : "<title>host</title>");
});
before(async () => {
  if (skip) return;
  await new Promise<void>((r) => server.listen(0, r));
  origin = `http://localhost:${(server.address() as { port: number }).port}`;
  browser = await puppeteer.launch({ executablePath, headless: true });
});
after(async () => {
  await browser?.close();
  server.close();
});

// Plays code the way components/code-preview.tsx does, until `until` appears.
async function play(code: string, until: string) {
  const preview = await buildPreview(code, origin);
  assert.ok("html" in preview, JSON.stringify(preview));
  const page = await browser.newPage();
  try {
    await page.goto(origin);
    await page.evaluate((html) => {
      const said: string[] = [];
      Object.assign(window, { said });
      addEventListener("message", (e) => said.push(e.data.motionlensPreview));
      const frame = document.createElement("iframe");
      frame.setAttribute("sandbox", "allow-scripts");
      frame.srcdoc = html;
      document.body.append(frame);
    }, preview.html);
    const deadline = Date.now() + 15_000;
    for (;;) {
      const text = await page.frames()[1]?.evaluate(() => document.body?.innerText ?? "").catch(() => "");
      const said = await page.evaluate(() => (window as unknown as { said: string[] }).said.join("\n"));
      if (`${text}\n${said}`.includes(until)) return;
      assert.ok(Date.now() < deadline, `never saw "${until}". Page: ${text}. Errors: ${said}`);
      await new Promise((r) => setTimeout(r, 50));
    }
  } finally {
    await page.close();
  }
}

test("plays each shape of generated code", { skip }, async () => {
  await play(
    `"use client";
     import { motion, useReducedMotion } from "framer-motion";
     type Props = { label?: string };
     export function Card({ label = "a </script> b" }: Props) {
       useReducedMotion();
       return <motion.p animate={{ opacity: [0, 1] }} className="p-4">{label}</motion.p>;
     }`,
    "a </script> b",
  );
  await play(
    `import { useRef } from "react"; import gsap from "gsap"; import { useGSAP } from "@gsap/react";
gsap.registerPlugin(useGSAP);
const Title = () => <h1>gsap react</h1>;
const Hero = () => { const r = useRef(null); useGSAP(() => { gsap.from("h1", { y: 20 }); }, { scope: r }); return <div ref={r}><Title /></div>; };`,
    "gsap react",
  );
  await play(
    `<!DOCTYPE html><html><head></head><body><p id="t"></p><script type="module">import gsap from "gsap"; gsap.to("#t", { duration: 0.1, onComplete: () => { t.textContent = "gsap page"; } });</script></body></html>`,
    "gsap page",
  );
});

test("reports an error instead of staying blank", { skip }, () =>
  play(`export default function X() { throw new Error("boom"); }`, "boom"));

test("can't reach the site's cookies, its page or the network", { skip }, () =>
  play(
    `import { useEffect, useState } from "react";
     const attempt = (f) => { try { return String(f()); } catch { return "blocked"; } };
     export default function X() {
       const [net, setNet] = useState("waiting");
       useEffect(() => { fetch(${JSON.stringify("https://motionlens.dev/")}, { mode: "no-cors" }).then(() => setNet("open"), () => setNet("blocked")); }, []);
       return <p>{[attempt(() => document.cookie), attempt(() => parent.document.title), attempt(() => localStorage.length), net].join(",")}</p>;
     }`,
    "blocked,blocked,blocked,blocked",
  ));

test("says why some code can't play", async () => {
  const reason = async (code: string) => {
    const p = await buildPreview(code, "http://x");
    return "reason" in p ? p.reason : "played";
  };
  assert.match(await reason(`import { View } from "react-native"; export default () => <View />;`), /phone/);
  assert.match(await reason(`import * as THREE from "three"; export default () => <p>{THREE.REVISION}</p>;`), /uses three/);
  assert.match(await reason("const el = <p />;"), /isn't a complete component/);
  assert.match(await reason(`export default function X() { return <div style={{`), /isn't a complete component/);
});
