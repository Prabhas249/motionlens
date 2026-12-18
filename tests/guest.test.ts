import { test } from "node:test";
import assert from "node:assert/strict";
import { guestAllowed } from "../lib/rate-limit";

const req = (ip: string) => new Request("https://motionlens.dev/api/analyze", { headers: { "x-forwarded-for": `${ip}, 10.0.0.1` } });

test("guests get a daily cap per address; signed-in users don't", () => {
  const now = 1_000_000;
  for (let i = 0; i < 6; i++) assert.equal(guestAllowed(req("1.1.1.1"), "run", true, now), true);
  assert.equal(guestAllowed(req("1.1.1.1"), "run", true, now), false);
  assert.equal(guestAllowed(req("2.2.2.2"), "run", true, now), true, "another address has its own cap");
  assert.equal(guestAllowed(req("1.1.1.1"), "run", false, now), true, "accounts are not capped here");
  assert.equal(guestAllowed(req("1.1.1.1"), "run", true, now + 25 * 3600_000), true, "the cap resets after a day");
});
