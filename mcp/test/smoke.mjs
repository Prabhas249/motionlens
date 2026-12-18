// Starts the built server over stdio, the way an MCP client does.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const env = { PATH: process.env.PATH, HOME: process.env.HOME }; // no keys
const client = new Client({ name: "smoke", version: "0" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: ["dist/index.js"], env }));

const { tools } = await client.listTools();
assert.deepEqual(tools.map((t) => t.name).sort(), ["analyze_url", "analyze_video", "compare_urls", "measure_url"]);

const res = await client.callTool({ name: "analyze_video", arguments: { path: "/nope.mp4" } });
assert.equal(res.isError, true);
assert.match(res.content[0].text, /no API key is set.*GEMINI_API_KEY/s);

// measure_url needs a browser but no key.
const site = createServer((_, r) => {
  r.setHeader("content-type", "text/html");
  r.end(`<style>@keyframes up{from{opacity:0}to{opacity:1}}p{animation:up 640ms cubic-bezier(.16,1,.3,1) both}</style>
    <p>one</p><p style="animation-delay:90ms">two</p>`);
});
await new Promise((r) => site.listen(0, r));
const url = `http://localhost:${site.address().port}/`;
const measured = await client.callTool({ name: "measure_url", arguments: { url, seconds: 3 } });
assert.ok(!measured.isError, measured.content[0].text);
assert.match(measured.content[0].text, /opacity \| 0 → 1 \| \S+ \| 640ms \| cubic-bezier\(0\.16, 1, 0\.3, 1\) \| 90ms × 2/);

// compare_urls: the same page matches itself; a slower copy is called out.
const slow = createServer((_, r) => {
  r.setHeader("content-type", "text/html");
  r.end(`<style>@keyframes up{from{opacity:0}to{opacity:1}}p{animation:up 900ms cubic-bezier(.16,1,.3,1) both}</style>
    <p>one</p><p style="animation-delay:90ms">two</p>`);
});
await new Promise((r) => slow.listen(0, r));
const same = await client.callTool({ name: "compare_urls", arguments: { reference: url, yours: url, seconds: 3 } });
assert.match(same.content[0].text, /\*\*1 of 1\*\* motions/, same.content[0].text);
const off = await client.callTool({
  name: "compare_urls",
  arguments: { reference: url, yours: `http://localhost:${slow.address().port}/`, seconds: 3 },
});
assert.match(off.content[0].text, /\| opacity \| duration \| 640ms \| 900ms \|/, off.content[0].text);

slow.close();
site.close();
await client.close();
console.log("ok: lists its tools, explains a missing key, and measures and compares pages without one");
process.exit(0);
