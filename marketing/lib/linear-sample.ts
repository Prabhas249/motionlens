// Real output: linear.app's home page load, read by MotionLens's recorder from
// the running page on 18 Dec 2026 (32 animations). Rows that move together are
// merged here and the names are ours; every number is exactly what was measured.

export type SampleRow = {
  name: string;
  what: string;
  start: number; // ms from first paint
  duration: number; // ms
  easing: string;
  bezier: [number, number, number, number];
  stagger?: { count: number; gap: number };
};

export const LINEAR_SAMPLE = {
  site: "linear.app",
  measured: 32,
  seconds: 8,
  rows: [
    { name: "Headline lines", what: "rise 20% + fade in", start: 50, duration: 1000, easing: "cubic-bezier(0.25, 0.1, 0.25, 1)", bezier: [0.25, 0.1, 0.25, 1], stagger: { count: 8, gap: 30 } },
    { name: "Product frame wrapper", what: "fade in", start: 50, duration: 500, easing: "ease-in-out", bezier: [0.42, 0, 0.58, 1] },
    { name: "Get started buttons", what: "rise 20% + fade in", start: 450, duration: 1000, easing: "cubic-bezier(0.25, 0.1, 0.25, 1)", bezier: [0.25, 0.1, 0.25, 1] },
    { name: "Shine flash", what: "flash in and out", start: 450, duration: 1500, easing: "cubic-bezier(0.42, 0, 0.58, 1)", bezier: [0.42, 0, 0.58, 1] },
    { name: "App screenshot", what: "rise 48px, unblur 6px, fade", start: 850, duration: 1600, easing: "cubic-bezier(0.23, 1, 0.32, 1)", bezier: [0.23, 1, 0.32, 1] },
    { name: "Sidebar and panels", what: "fade in", start: 950, duration: 800, easing: "cubic-bezier(0.455, 0.03, 0.515, 0.955)", bezier: [0.455, 0.03, 0.515, 0.955] },
    { name: "Stacked cards", what: "rise 8–18px + fade in", start: 1550, duration: 1200, easing: "cubic-bezier(0.23, 1, 0.32, 1)", bezier: [0.23, 1, 0.32, 1], stagger: { count: 3, gap: 80 } },
    { name: "Composer", what: "rise 32px, unblur 6px, fade", start: 1750, duration: 1400, easing: "cubic-bezier(0.23, 1, 0.32, 1)", bezier: [0.23, 1, 0.32, 1] },
    { name: "“New: Workbench” pill", what: "rise 20% + fade in", start: 1850, duration: 1000, easing: "cubic-bezier(0.25, 0.1, 0.25, 1)", bezier: [0.25, 0.1, 0.25, 1] },
    { name: "Customer logos", what: "fade in", start: 2450, duration: 1000, easing: "ease", bezier: [0.25, 0.1, 0.25, 1] },
  ] satisfies SampleRow[],
};

/** "cubic-bezier(0.25, 0.1, 0.25, 1)" → "(.25, .1, .25, 1)" */
export const shortEasing = (e: string) =>
  e.replace(/^cubic-bezier\((.*)\)$/, (_, n: string) => `(${n.split(",").map((x) => x.trim().replace(/^(-?)0\./, "$1.")).join(", ")})`);
