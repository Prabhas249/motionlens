import assert from "node:assert/strict";
import { test } from "node:test";
import { easingOf, ms, prettyElement, slug, toMarkdown } from "../lib/blueprint-export";

test("file names come from the title", () => {
  assert.equal(slug("A clean, two-beat load entrance!"), "a-clean-two-beat-load-entrance");
  assert.equal(slug("../../etc"), "etc");
  assert.equal(slug(undefined), "motion-blueprint");
});

test("times read naturally", () => assert.deepEqual([ms(240), ms(1000), ms(1530)], ["240ms", "1s", "1.53s"]));

test("markdown keeps its table intact and fences code safely", () => {
  const md = toMarkdown(
    { summary: "T", motion: [{ element: "a|b\nc", start_ms: 300, duration_ms: 200, bezier: [0, 0, 0.2, 1] }, { element: "old" }] },
    [{ t: 0.42, annotations: [{ label: "Fades in" }] }],
    { CSS: "x ``` y" },
  );
  assert.match(md, /\| a\\\|b c \| – \| – \| 300ms \| 200ms \| cubic-bezier\(0, 0, 0\.2, 1\) \| – \|/);
  assert.match(md, /\| old \| – \| – \| – \| – \| – \| – \|/);
  assert.match(md, /1\. \*\*0\.42s\*\* Fades in/);
  assert.match(md, /````html\nx ``` y\n````/);
});

test("a straight-line bezier is called linear", () => {
  assert.equal(easingOf({ bezier: [0, 0, 1, 1] }), "linear");
  assert.equal(easingOf({ easing: "ease-out" }), "ease-out");
});

test("storyboard lines carry the frame time and the gap to the next frame", () => {
  const frames = [
    { img: "", label: "Card rises", t: 0.42 },
    { img: "", label: "Card settles", t: 0.68 },
    { img: "", label: "Undated" },
  ];
  const md = toMarkdown({ title: "x", timeline: [] } as never, frames);
  assert.match(md, /1\. \*\*0\.42s\*\* \(next in 260ms\) Card rises/);
  assert.match(md, /2\. \*\*0\.68s\*\* Card settles/);
  assert.match(md, /3\. Undated/);
});

test("measured elements get readable names, not build hashes", () => {
  assert.deepEqual(prettyElement('span.QI8oKG_titleLine._1pOi_G_enter "Where"'), { name: "“Where”", detail: "span · titleLine enter" });
  assert.deepEqual(prettyElement("span._1pOi_G_caret"), { name: "caret", detail: "span" });
  assert.equal(prettyElement('div.YX15kq_frame "HomeIssuesDocumentsPulseFavorites"').name, "frame");
  assert.equal(prettyElement("button").name, "button");
});
