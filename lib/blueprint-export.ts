// Timing labels and file exports for a Motion Blueprint. Shared by the dashboard and its tests.
import type { Blueprint, Motion } from "./engine/types";

type ExportFrame = { label?: string; t?: number; annotations?: { label?: string }[] };

export const isTimed = (m: Motion): m is Motion & { start_ms: number; duration_ms: number } =>
  Number.isFinite(m.start_ms) && Number.isFinite(m.duration_ms) && m.duration_ms! > 0;

export const ms = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(2)}s` : `${Math.round(n)}ms`);
/**
 * A measured element as people would name it. Selectors from the page carry
 * build hashes ("span.QI8oKG_titleLine._1pOi_G_enter \"Where\""); keep the
 * visible text when there is some, else the tag and the readable class names.
 */
export function prettyElement(el: string): { name: string; detail: string } {
  const text = el.match(/"([^"]+)"\s*$/)?.[1]?.trim();
  const sel = el.replace(/\s*"[^"]*"\s*$/, "").trim().split(/\s+/).pop() ?? el;
  const [tag, ...classes] = sel.split(".");
  // CSS-module hashes are a 6-character prefix ("QI8oKG_", "_1pOi_G_" when it would start with a digit).
  const readable = [...new Set(classes.map((c) => c.replace(/^_?[A-Za-z0-9_-]{6}_(?=[A-Za-z])/, "")).filter(Boolean))];
  const label = readable.slice(0, 2).join(" ");
  // Short visible text names the thing best; long text is usually a whole container's words run together.
  if (text && text.length <= 24) return { name: `“${text}”`, detail: [tag, label].filter(Boolean).join(" · ") };
  const quote = text ? `“${text.slice(0, 22)}…”` : "";
  return { name: label || tag || el, detail: [tag, quote].filter(Boolean).join(" · ") };
}

export const isBezier = (b: unknown): b is number[] => Array.isArray(b) && b.length === 4 && b.every(Number.isFinite);
export function easingOf(m: Motion): string {
  if (!isBezier(m.bezier)) return m.easing || "";
  const [x1, y1, x2, y2] = m.bezier;
  return x1 === y1 && x2 === y2 ? "linear" : `cubic-bezier(${m.bezier.join(", ")})`;
}

export function slug(title: string | undefined): string {
  const s = (title ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "");
  return s || "motion-blueprint";
}

const cell = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").replace(/\|/g, "\\|").trim() || "–";
const table = (head: string[], rows: unknown[][]) =>
  [head, head.map(() => "---"), ...rows.map((r) => r.map(cell))].map((r) => `| ${r.join(" | ")} |`).join("\n");

export function toMarkdown(bp: Blueprint, frames: ExportFrame[] = [], code: Record<string, string> = {}): string {
  const out = [`# ${bp.summary || "Motion Blueprint"}`];
  if (bp.story) out.push(bp.story);
  if (bp.motion?.length) {
    out.push(
      "## Motion",
      table(
        ["Element", "Change", "From → to", "Start", "Duration", "Easing", "Stagger"],
        bp.motion.map((m) => [
          m.element, m.change, [m.from, m.to].filter(Boolean).join(" → "),
          isTimed(m) ? ms(m.start_ms) : "", isTimed(m) ? ms(m.duration_ms) : "", easingOf(m), m.stagger_ms ? ms(m.stagger_ms) : "",
        ]),
      ),
    );
  }
  if (bp.measured?.length) {
    out.push(
      "## Read from the live page",
      table(
        ["Element", "Property", "From → to", "Start", "Duration", "Easing", "Stagger", "Repeats"],
        bp.measured.map((m) => [
          m.element, m.property, `${m.from} → ${m.to}`, ms(m.start_ms), ms(m.duration_ms), m.easing,
          m.count ? `${ms(m.stagger_ms ?? 0)} × ${m.count}` : "", m.iterations === 1 ? "" : m.iterations === "infinite" ? "forever" : `${m.iterations}×`,
        ]),
      ),
    );
  }
  if (frames.length) {
    const lines = frames.map((f, i) => {
      const captions = (f.annotations ?? []).map((a) => a.label).filter(Boolean).join("; ") || f.label || `Moment ${i + 1}`;
      const next = frames[i + 1]?.t;
      const time = f.t === undefined ? "" : `**${f.t.toFixed(2)}s**${next === undefined ? "" : ` (next in ${ms((next - f.t) * 1000)})`} `;
      return `${i + 1}. ${time}${captions}`;
    });
    out.push("## Storyboard", lines.join("\n"));
  }
  if (bp.blind_spots?.length) out.push("## Blind spots", bp.blind_spots.map((b) => `- ${b}`).join("\n"));
  if (bp.agent_prompt) out.push("## Agent prompt", bp.agent_prompt);
  for (const [framework, source] of Object.entries(code)) {
    // A fence longer than any run of backticks inside the code.
    const fence = "`".repeat(Math.max(3, ...[...source.matchAll(/`+/g)].map((m) => m[0].length + 1)));
    out.push(`## Code: ${framework}`, `${fence}${framework === "CSS" ? "html" : "tsx"}\n${source}\n${fence}`);
  }
  return out.join("\n\n") + "\n";
}
