"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/brand-mark";

export type Step = { label: string; detail?: string; state: "done" | "now" | "next" };

/** What's happening during a run. Steps come from real events, never a timer pretending to know. */
export function RunStatus({ title, steps, note, compact = false }: { title: string; steps: Step[]; note?: string; compact?: boolean }) {
  const [elapsed, setElapsed] = React.useState(0);
  React.useEffect(() => {
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const clock = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;

  return (
    <div className={cn("flex flex-col items-center px-6", compact ? "pt-10 pb-8" : "h-full justify-center py-12")}>
      <div className={cn("w-full", compact ? "max-w-[880px]" : "max-w-[420px]")}>
        <BrandMark playing className={compact ? "size-8 text-primary" : "size-12 text-primary"} />
        <h2 className="mt-6 truncate text-[22px] font-medium leading-[1.15] tracking-[-0.025em]">{title}</h2>
        <ol className={cn("mt-6 space-y-3", compact && "max-w-[560px]")} aria-live="polite">
          {steps.map((s) => (
            <li key={s.label} className="flex items-start gap-3 text-[14px] leading-[1.45]">
              <span
                aria-hidden
                className={cn(
                  "mt-[3px] grid size-4 shrink-0 place-items-center rounded-full transition-[background-color,border-color] duration-150 ease-out",
                  s.state === "done" && "bg-foreground text-background",
                  s.state === "now" && "border-[1.5px] border-primary",
                  s.state === "next" && "border-[1.5px] border-border",
                )}
              >
                {s.state === "done" && <Check className="pop-in size-2.5" strokeWidth={3} />}
                {s.state === "now" && <span className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse" />}
              </span>
              <span className={cn("min-w-0 flex-1", s.state === "next" && "text-muted-foreground")}>
                {s.label}
                {s.detail && <span className="block text-[13px] text-muted-foreground">{s.detail}</span>}
              </span>
              {s.state === "now" && <span className="font-mono text-[12px] tabular-nums text-muted-foreground">{clock}</span>}
              <span className="sr-only">{s.state === "done" ? "done" : s.state === "now" ? "in progress" : "waiting"}</span>
            </li>
          ))}
        </ol>
        {note && <p className={cn(compact ? "mt-5" : "mt-8", "text-[13px] leading-[1.5] text-muted-foreground")}>{note}</p>}
      </div>
    </div>
  );
}
