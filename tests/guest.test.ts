import { test } from "node:test";
import assert from "node:assert/strict";
import { guestAllowed, type DailyStore } from "../lib/rate-limit";

const req = (ip: string) => new Request("https://motionlens.dev/api/analyze", { headers: { "x-forwarded-for": `${ip}, 10.0.0.1` } });
const offline: DailyStore = async () => null;

/** An in-memory stand-in for the database counter, recording the keys it sees. */
function fakeStore() {
  const counts = new Map<string, number>();
  const store: DailyStore = async (key, limit) => {
    const n = (counts.get(key) ?? 0) + 1;
    counts.set(key, n);
    return n <= limit;
  };
  return { store, counts };
}

test("guests get a daily cap per address; signed-in users don't", async () => {
  const now = 1_000_000;
  for (let i = 0; i < 6; i++) assert.equal(await guestAllowed(req("1.1.1.1"), "run", true, now, offline), true);
  assert.equal(await guestAllowed(req("1.1.1.1"), "run", true, now, offline), false);
  assert.equal(await guestAllowed(req("2.2.2.2"), "run", true, now, offline), true, "another address has its own cap");
  assert.equal(await guestAllowed(req("1.1.1.1"), "run", false, now, offline), true, "accounts are not capped here");
  assert.equal(await guestAllowed(req("1.1.1.1"), "run", true, now + 25 * 3600_000, offline), true, "the cap resets after a day");
});

test("the shared store decides, so a fresh server instance can't reset the cap", async () => {
  // This instance's memory has never seen 3.3.3.3, but the shared count is already over the cap.
  const overCap: DailyStore = async (key) => (key === "guest-run:all" ? true : false);
  assert.equal(await guestAllowed(req("3.3.3.3"), "run", true, 5_000_000, overCap), false);
});

test("the site-wide cap stops guest runs once the day's budget is spent", async () => {
  const { store } = fakeStore();
  process.env.GUEST_RUNS_PER_DAY = "3";
  try {
    const now = 9_000_000;
    const ok = [];
    for (const ip of ["4.0.0.1", "4.0.0.2", "4.0.0.3", "4.0.0.4"]) ok.push(await guestAllowed(req(ip), "run", true, now, store));
    assert.deepEqual(ok, [true, true, true, false]);
    assert.equal(await guestAllowed(req("4.0.0.5"), "film", true, now, store), true, "filming has no site-wide cap");
  } finally {
    delete process.env.GUEST_RUNS_PER_DAY;
  }
});

test("counters never hold a raw address", async () => {
  const { store, counts } = fakeStore();
  await guestAllowed(req("5.6.7.8"), "film", true, 12_000_000, store);
  for (const key of counts.keys()) assert.ok(!key.includes("5.6.7.8"), key);
});
