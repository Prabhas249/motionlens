import assert from "node:assert/strict";
import { test } from "node:test";
import { isSafeKey, r2DeletePrefix } from "../lib/r2";
import { assertPublicUrl, normalizeUrl, UnsafeUrlError } from "../lib/safe-url";

test("private, local and credentialed URLs are refused", async () => {
  for (const url of [
    "http://localhost/", "http://127.0.0.1/", "http://10.0.0.4/", "http://172.16.0.1/", "http://192.168.1.1/",
    "http://169.254.169.254/latest/meta-data", "http://[::1]/", "http://[::ffff:127.0.0.1]/", "http://[fd00::1]/",
    "http://2130706433/", "http://0x7f.1/", "file:///etc/passwd", "ftp://example.com/", "http://a:b@example.com/",
    "http://printer.local/", "http://metadata.google.internal/",
  ]) await assert.rejects(assertPublicUrl(url), UnsafeUrlError, url);
});

test("public addresses are allowed", async () => {
  assert.equal((await assertPublicUrl("https://1.1.1.1/x")).hostname, "1.1.1.1");
});

test("object keys can't escape their prefix", () => {
  assert.ok(isSafeKey("uid/clips/a.mp4"));
  for (const key of ["", "uid/../other/a.mp4", "uid//a", "/uid/a", "uid/./a", "uid\\a"]) assert.ok(!isSafeKey(key), key);
});

test("a prefix delete must name exactly one user", async () => {
  for (const p of ["", "/", "clips/", "11111111-1111-1111-1111-111111111111"]) await assert.rejects(r2DeletePrefix(p));
});

test("a bare domain gets https, and a pasted localhost stays blocked", async () => {
  assert.equal(normalizeUrl(" linear.app "), "https://linear.app");
  assert.equal(normalizeUrl("http://example.com/x"), "http://example.com/x");
  await assert.rejects(assertPublicUrl(normalizeUrl("localhost:3000")), UnsafeUrlError);
});
