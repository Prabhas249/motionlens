import assert from "node:assert/strict";
import { test } from "node:test";
import { isFramework, keyFrames } from "../lib/codegen";
import { allow } from "../lib/rate-limit";

test("only known frameworks are accepted", () => {
  assert.ok(isFramework("React Native"));
  for (const v of ["toString", "", null, "Flutter"]) assert.ok(!isFramework(v), String(v));
});

test("keyFrames keeps the first and last frame", () => {
  const picked = keyFrames(["a", "b", "c", "d", "e", "f", "g"]);
  assert.equal(picked.length, 4);
  assert.deepEqual([picked[0], picked[3]], ["a", "g"]);
});

test("the limiter counts per key and lets go after the window", () => {
  assert.deepEqual([1, 2, 3].map((t) => allow("a", 2, 100, t)), [true, true, false]);
  assert.ok(allow("b", 2, 100, 3));
  assert.ok(allow("a", 2, 100, 102));
});
