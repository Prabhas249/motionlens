import assert from "node:assert/strict";
import { test } from "node:test";
import { countWith, href, matches, readFilter, type GalleryItem } from "../lib/gallery-filter";

const items: GalleryItem[] = [
  { slug: "a", title: "A", mode: "annotated", tags: ["stagger", "entrance"] },
  { slug: "b", title: "B", mode: "precision", tags: ["Spring", "pop-in"] },
  { slug: "c", title: "C", mode: "standard", tags: ["ambient", "loop"] },
];

test("the URL round-trips and ignores unknown values", () => {
  const f = readFilter(new URLSearchParams("type=stagger&mode=precision&x=1"));
  assert.deepEqual(f, { type: "stagger", mode: "precision" });
  assert.equal(href(f), "?type=stagger&mode=precision");
  assert.deepEqual(readFilter(new URLSearchParams("type=nope&mode=fast")), { type: undefined, mode: undefined });
  assert.equal(href({}), "");
});

test("annotated counts as standard, and tags match case-insensitively", () => {
  assert.deepEqual(items.filter((i) => matches(i, { mode: "standard" })).map((i) => i.slug), ["a", "c"]);
  assert.deepEqual(items.filter((i) => matches(i, { type: "spring" })).map((i) => i.slug), ["b"]);
});

test("filters combine, and counts keep the other filter", () => {
  assert.equal(countWith(items, { type: "entrance", mode: "precision" }), 1);
  assert.equal(countWith(items, { type: "loop", mode: "precision" }), 0);
  assert.equal(countWith(items, {}), 3);
});
