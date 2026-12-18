"use client";

import * as React from "react";
import { Curve } from "@/components/motion-timeline";
import { ms, prettyElement } from "@/lib/blueprint-export";
import type { MeasuredMotion } from "@/lib/engine/types";

const KEYWORDS: Record<string, number[]> = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  "ease-in": [0.42, 0, 1, 1],
  "ease-out": [0, 0, 0.58, 1],
  "ease-in-out": [0.42, 0, 0.58, 1],
};

/** The four numbers behind an easing, when it has them (steps() and springs don't). */
function bezierOf(easing: string): number[] | null {
  const e = easing.replace(/^≈\s*/, "").trim();
  if (KEYWORDS[e]) return KEYWORDS[e];
  const m = e.match(/^cubic-bezier\(([^)]+)\)$/);
  const n = m?.[1].split(",").map(Number);
  return n && n.length === 4 && n.every(Number.isFinite) ? n : null;
}

const SHOW = 10;

/** "cubic-bezier(0.25, 0.1, 0.25, 1)" reads as "(.25, .1, .25, 1)" so the column stays narrow. */
const compact = (easing: string) =>
  easing.replace(/^cubic-bezier\((.*)\)$/, (_, n: string) => `(${n.split(",").map((x) => x.trim().replace(/^(-?)0\./, "$1.")).join(", ")})`);

/** Every animation read from the running page, in the order it starts. These are exact, not estimates. */
export function MeasuredTable({ rows }: { rows: MeasuredMotion[] }) {
  const [all, setAll] = React.useState(false);
  const sorted = React.useMemo(() => [...rows].sort((a, b) => a.start_ms - b.start_ms), [rows]);
  const shown = all ? sorted : sorted.slice(0, SHOW);

  return (
    <div className="overflow-hidden rounded-xl border">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b text-[12px] text-muted-foreground">
              <th scope="col" className="py-2.5 pr-3 pl-4 font-normal">Element</th>
              <th scope="col" className="px-3 py-2.5 font-normal">Change</th>
              <th scope="col" className="px-3 py-2.5 text-right font-normal">Starts</th>
              <th scope="col" className="px-3 py-2.5 text-right font-normal">Lasts</th>
              <th scope="col" className="py-2.5 pr-4 pl-3 font-normal">Easing</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((m, i) => {
              const el = prettyElement(m.element);
              const b = bezierOf(m.easing);
              const repeats = m.iterations === "infinite" ? "loops" : m.iterations > 1 ? `${m.iterations}×` : "";
              return (
                <tr key={i} className="border-b align-top last:border-b-0 transition-[background-color] duration-100 hover:bg-muted/40">
                  <td className="max-w-[190px] py-2.5 pr-3 pl-4">
                    <div className="truncate font-medium" title={m.element}>{el.name}</div>
                    {el.detail && <div className="truncate text-[12px] text-muted-foreground">{el.detail}</div>}
                  </td>
                  <td className="max-w-[200px] px-3 py-2.5">
                    <div className="truncate">{m.property}</div>
                    <div className="truncate font-mono text-[12px] text-muted-foreground" title={`${m.from} → ${m.to}`}>
                      {m.from} → {m.to}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{m.start_ms < 0 ? "before" : ms(m.start_ms)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {ms(m.duration_ms)}
                    {(m.count ?? 0) > 1 && (
                      <div className="whitespace-nowrap text-[12px] text-muted-foreground" title={`${m.count} elements, ${ms(m.stagger_ms ?? 0)} apart`}>
                        ×{m.count} · {ms(m.stagger_ms ?? 0)}
                      </div>
                    )}
                    {repeats && <div className="text-[12px] text-muted-foreground">{repeats}</div>}
                  </td>
                  <td className="py-2.5 pr-4 pl-3">
                    <div className="flex items-center gap-2">
                      {b ? <Curve b={b} /> : <span className="size-4 shrink-0" />}
                      <span className="whitespace-nowrap font-mono text-[12px]" title={m.easing}>{compact(m.easing)}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {sorted.length > SHOW && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="w-full border-t py-2.5 text-[13px] text-muted-foreground transition-[background-color,color] duration-100 hover:bg-muted/40 hover:text-foreground"
        >
          {all ? "Show fewer" : `Show all ${sorted.length}`}
        </button>
      )}
    </div>
  );
}
