"use client";

import * as React from "react";
import { isLocalId, putLocal } from "@/lib/local-history";
import { Loader2, Copy, Check, RotateCcw, AlertCircle, Download } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { MeasuredTable } from "@/components/measured-table";
import AnnotatedFrame from "@/app/AnnotatedFrame";
import { CodePreview } from "@/components/code-preview";
import { MotionTimeline } from "@/components/motion-timeline";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isTimed, ms, slug, toMarkdown } from "@/lib/blueprint-export";
import type { Blueprint } from "@/lib/engine/types";

export type Mode = "standard" | "annotated" | "precision";
export type Frame = {
  img: string;
  label?: string;
  t?: number;
  annotations?: { bbox?: number[]; label?: string; arrow?: string; glyph?: string }[];
};
export type { Blueprint } from "@/lib/engine/types";

function download(name: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const CONF: Record<string, string> = {
  high: "text-emerald-400 border-emerald-400/30 bg-emerald-400/10",
  medium: "text-amber-400 border-amber-400/30 bg-amber-400/10",
  low: "text-red-400 border-red-400/30 bg-red-400/10",
};

export function BlueprintView({
  blueprint,
  frames,
  mode,
  storyboardLoading = false,
  analysisId = null,
  cached = false,
  savedCode,
  onReset,
  onCorrection,
}: {
  blueprint: Blueprint | null;
  frames: Frame[];
  mode: Mode;
  storyboardLoading?: boolean;
  analysisId?: string | null;
  /** The same clip and settings ran before, so this is that run, at no cost. */
  cached?: boolean;
  savedCode?: Record<string, string>;
  onReset: () => void;
  onCorrection: (c: unknown) => void;
}) {
  // Enlarged storyboard frame (click a frame / ⤢ on an annotated one). For
  // annotated frames the src is the CANVAS export, so callouts + nudges show.
  const [lightbox, setLightbox] = React.useState<{ src: string; caption?: string } | null>(null);
  // Storyboard callouts on/off — off shows the clean frames (placement misses
  // become dismissible instead of trust-killers).
  const [callouts, setCallouts] = React.useState(true);
  const [framework, setFramework] = React.useState("Framer Motion");
  const [code, setCode] = React.useState("");
  const [genning, setGenning] = React.useState(false);
  const [codeError, setCodeError] = React.useState("");
  // Code already generated for this analysis (framework → code). Seeded from the
  // saved copy on load and filled as new frameworks are generated, so we never
  // regenerate the same thing twice (reopening history is instant).
  const codeCacheRef = React.useRef<Record<string, string>>({});
  // Generation sequence: bumped on every genCode call so a stale stream (user
  // switched framework or opened another analysis mid-generation) can't write
  // interleaved code into the view or pollute the cache of the newer analysis.
  const genSeqRef = React.useRef(0);
  // Cancels the request a newer one replaced, so the server stops generating code nobody will see.
  const genAbortRef = React.useRef<AbortController | null>(null);
  React.useEffect(() => () => genAbortRef.current?.abort(), []);

  React.useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setLightbox(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  const bp = blueprint;
  const conf = bp?.confidence ? CONF[bp.confidence.toLowerCase()] ?? CONF.medium : null;

  async function genCode(fw?: string, again = false) {
    if (!bp) return;
    const seq = ++genSeqRef.current;
    genAbortRef.current?.abort();
    const ctrl = (genAbortRef.current = new AbortController());
    const live = () => genSeqRef.current === seq; // am I still the latest request?
    const useFw = fw ?? framework;
    // Already have this framework's code? Show it instantly — no regeneration.
    const cached = codeCacheRef.current[useFw];
    setCodeError("");
    if (cached && !again) {
      setGenning(false);
      setCode(cached);
      return;
    }
    setGenning(true);
    setCode("");
    // A failed "Regenerate" leaves the version you already had.
    const fail = (message?: string) => {
      setCode(cached ?? "");
      setCodeError(message ?? "The code couldn't be generated. Please try again.");
    };
    const strip = (s: string) => s.replace(/^```[a-z]*\n?/i, "").replace(/\n?```\s*$/i, "");
    try {
      const res = await fetch("/api/generate-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blueprint: bp, framework: useFw, frames: frames.map((f) => f.img) }),
        signal: ctrl.signal,
      });
      if (!live()) {
        res.body?.cancel().catch(() => {});
        return;
      }
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null);
        if (live()) fail(body?.error);
        return;
      }
      // Stream the code in live so it appears as it's written.
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (!live()) {
          reader.cancel().catch(() => {});
          return;
        }
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setCode(strip(acc));
      }
      const final = strip(acc).trim();
      if (!final) return fail();
      setCode(final);
      // Cache locally + persist onto the analysis so reopening never regenerates.
      codeCacheRef.current[useFw] = final;
      if (isLocalId(analysisId)) {
        void putLocal({ id: analysisId!, code: { [useFw]: final } });
      } else if (analysisId) {
        fetch("/api/save-code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: analysisId, framework: useFw, code: final }),
        }).catch(() => {});
      }
    } catch {
      if (live()) fail();
    } finally {
      if (live()) setGenning(false);
    }
  }

  // Auto-load code when an analysis loads: reuse the saved copy if present,
  // otherwise generate it once (fresh runs). Never regenerates on reopen.
  React.useEffect(() => {
    setLightbox(null); // a stale enlarged frame must not survive an analysis switch
    if (blueprint) {
      codeCacheRef.current = { ...(savedCode ?? {}) };
      void genCode();
    } else {
      genSeqRef.current++; // invalidate any in-flight generation
      genAbortRef.current?.abort();
      codeCacheRef.current = {};
      setCode("");
      setCodeError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blueprint]);

  if (!bp) return null;

  // RESULT
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between border-b px-4">
        {/* display name — the 2cr base pipeline (value "annotated") is NAMED Standard */}
        <span className="text-[13px] text-muted-foreground">
          {mode === "precision" ? "Precision" : "Standard"} analysis
          {!!bp.measured?.length && <span className="text-foreground"> · {bp.measured.length} measured from the page</span>}
          {cached && <span> · same clip as an earlier run, no credits spent</span>}
        </span>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs" />}>
              <Download className="size-3.5" /> Export
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => download(`${slug(bp.summary)}.md`, "text/markdown", toMarkdown(bp, frames, codeCacheRef.current))}
              >
                Markdown
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => download(`${slug(bp.summary)}.json`, "application/json", JSON.stringify(bp, null, 2))}
              >
                JSON
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" size="sm" onClick={onReset} className="h-7 gap-1.5 text-xs">
            <RotateCcw className="size-3.5" /> New analysis
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <div className="mx-auto max-w-3xl space-y-8">
          {/* The result arrives after a long wait: summary, then timings, then the
              storyboard, each a beat apart. Runs once, when the view mounts. */}
          <div className="enter space-y-2">
            {conf && (
              <span className={cn("inline-block rounded-full border px-2 py-0.5 text-[12px]", conf)}>
                {bp.confidence!.charAt(0).toUpperCase() + bp.confidence!.slice(1).toLowerCase()} confidence
              </span>
            )}
            {bp.summary && (
              <h2 className="text-pretty text-[19px] leading-[1.35] font-medium tracking-[-0.015em]">{bp.summary}</h2>
            )}
            {bp.story && <p className="text-pretty text-[14px] leading-[1.6] text-muted-foreground">{bp.story}</p>}
          </div>

          {!!bp.measured?.length && (
            <div className="enter" style={{ "--i": 1 } as React.CSSProperties}>
              <Section title="Measured from the page" note="Exact: read from the running code while it played.">
                <MeasuredTable rows={bp.measured} />
              </Section>
            </div>
          )}

          {storyboardLoading && frames.length === 0 && (
            <Section title="Storyboard">
              <div className="mb-3 flex items-center gap-2.5 text-[13px] text-muted-foreground">
                <BrandMark playing className="size-5 text-primary" /> Drawing the storyboard
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="aspect-[9/16] min-w-[200px] max-w-[240px] shrink-0 animate-pulse rounded-lg border bg-muted"
                  />
                ))}
              </div>
            </Section>
          )}

          {frames.length > 0 && (
            <div className="enter" style={{ "--i": 2 } as React.CSSProperties}>
            <Section title="Storyboard">
              {(mode === "annotated" || mode === "precision") && (
                <div className="mb-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCallouts((v) => !v)}
                    aria-pressed={callouts}
                    className={cn(
                      "rounded-full border px-2.5 py-0.5 text-[11px] transition-colors",
                      callouts
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted",
                    )}
                  >
                    Callouts {callouts ? "on" : "off"}
                  </button>
                </div>
              )}
              <div className="flex gap-3 overflow-x-auto pb-2">
                {frames.map((f, i) =>
                  mode === "annotated" || mode === "precision" ? (
                    <div key={i} className="min-w-[220px] max-w-[300px]">
                      <AnnotatedFrame
                        src={f.img}
                        annotations={f.annotations}
                        index={i}
                        isLast={i === frames.length - 1}
                        onCorrection={onCorrection}
                        showCallouts={callouts}
                        onExpand={(src) =>
                          setLightbox({ src, caption: f.annotations?.[0]?.label || f.label })
                        }
                      />
                      <p className="mt-1.5 h-4 font-mono text-[11px] tabular-nums text-muted-foreground">
                        {f.t !== undefined && `${f.t.toFixed(2)}s`}
                        {f.t !== undefined && frames[i + 1]?.t !== undefined && ` · next in ${ms((frames[i + 1].t! - f.t) * 1000)}`}
                      </p>
                    </div>
                  ) : (
                    <div key={i} className="min-w-[200px] max-w-[280px]">
                      <button
                        type="button"
                        className="block w-full cursor-zoom-in"
                        onClick={() => setLightbox({ src: f.img, caption: f.label || `Moment ${i + 1}` })}
                        aria-label={`Enlarge frame ${i + 1}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={f.img} alt={`frame ${i + 1}`} className="w-full rounded-lg border" />
                      </button>
                      <p className="mt-1.5 text-xs text-muted-foreground">{f.label || `Moment ${i + 1}`}</p>
                    </div>
                  ),
                )}
              </div>
            </Section>
            </div>
          )}

          {bp.beats && bp.beats.length > 0 && (
            <Section title="Animation flow">
              <ol className="space-y-1.5">
                {bp.beats.map((b, i) => (
                  <li key={`${i}-${b.slice(0, 24)}`} className="flex gap-2 text-sm">
                    <span className="text-muted-foreground tabular-nums">{i + 1}.</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ol>
            </Section>
          )}

          {bp.motion?.some(isTimed) && (
            <Section title="Timeline">
              <MotionTimeline motion={bp.motion} />
              {!!bp.measured?.length && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Based on {bp.measured.length} animation{bp.measured.length === 1 ? "" : "s"} read from the live page.
                </p>
              )}
            </Section>
          )}

          {bp.motion && bp.motion.length > 0 && (
            <Section title={`Motion (${bp.motion.length})`}>
              <ul className="divide-y rounded-xl border">
                {bp.motion.map((m, i) => {
                  const low = (m.confidence || "").toLowerCase() === "low" || m.inferred;
                  return (
                    <li key={i} className="px-4 py-3 text-[14px]">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <span className="font-medium">{m.element || "Element"}</span>
                        {m.change && <span className="text-muted-foreground">{m.change}</span>}
                        {low && (
                          <span className="rounded-full bg-amber-400/10 px-1.5 py-0.5 text-[11px] text-amber-400">
                            guessed
                          </span>
                        )}
                        {(m.from || m.to) && (
                          <span className="ml-auto font-mono text-[12px] text-muted-foreground">
                            {m.from}
                            {m.from && m.to ? " → " : ""}
                            {m.to}
                          </span>
                        )}
                      </div>
                      {m.purpose && <p className="mt-1 text-[13px] leading-[1.5] text-muted-foreground">{m.purpose}</p>}
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}

          {bp.feel && bp.feel.length > 0 && (
            <Section title="Feel">
              <div className="flex flex-wrap gap-2">
                {bp.feel.map((f) => (
                  <span key={f} className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground">
                    {f}
                  </span>
                ))}
              </div>
            </Section>
          )}

          {bp.blind_spots && bp.blind_spots.length > 0 && (
            <Section title="Blind spots">
              <ul className="space-y-1">
                {bp.blind_spots.map((b) => (
                  <li key={b} className="flex gap-2 text-sm text-muted-foreground">
                    <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-amber-400" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {bp.agent_prompt && (
            <Section title="Agent prompt">
              <div className="relative rounded-lg border bg-card p-3">
                <pre className="whitespace-pre-wrap pr-24 text-xs leading-relaxed text-foreground/90">
                  {bp.agent_prompt}
                </pre>
                <CopyButton text={bp.agent_prompt} className="absolute top-2 right-2" />
              </div>
            </Section>
          )}

          {/* Code generation */}
          <Section title="Code">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {["Framer Motion", "CSS", "GSAP", "Tailwind", "React Native"].map((fw) => (
                  <button
                    key={fw}
                    disabled={genning}
                    onClick={() => {
                      setFramework(fw);
                      genCode(fw);
                    }}
                    aria-pressed={framework === fw}
                    className={cn(
                      "h-8 rounded-full px-3 text-[13px] transition-[background-color,color] duration-150 ease-out active:scale-[0.96] disabled:opacity-60",
                      framework === fw
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {fw}
                  </button>
                ))}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => genCode(undefined, true)}
                  disabled={genning}
                  className="ml-auto h-7 gap-1.5 text-xs"
                >
                  {genning ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="size-3.5" />
                  )}
                  {genning ? "Generating…" : "Regenerate"}
                </Button>
              </div>
              {genning && !code && (
                <div className="flex items-center gap-2.5 rounded-xl border p-4 text-[13px] text-muted-foreground">
                  <BrandMark playing className="size-5 text-primary" /> Writing {framework} code
                </div>
              )}
              {codeError && <p className="text-xs text-red-400" role="alert">{codeError}</p>}
              {code && !genning && <CodePreview code={code} poster={frames[0]?.img} />}
              {code && (
                <div className="relative rounded-lg border bg-card p-3">
                  <pre className="overflow-x-auto whitespace-pre text-xs leading-relaxed text-foreground/90">
                    {code}
                  </pre>
                  <CopyButton text={code} className="absolute top-2 right-2" />
                </div>
              )}
            </div>
          </Section>
        </div>
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex cursor-zoom-out flex-col items-center justify-center gap-3 bg-black/85 p-6 backdrop-blur-sm"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged storyboard frame"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox.src}
            alt={lightbox.caption || "storyboard frame"}
            className="max-h-[85vh] max-w-[92vw] rounded-lg border object-contain"
          />
          {lightbox.caption && (
            <p className="max-w-xl text-center text-sm text-muted-foreground">{lightbox.caption}</p>
          )}
          <span className="text-[11px] text-muted-foreground/60">click anywhere or press Esc to close</span>
        </div>
      )}
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-[15px] font-medium tracking-[-0.01em]">{title}</h3>
        {note && <p className="mt-0.5 text-[13px] text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** Copy with the icon crossfading to a tick: scale .25 → 1, blur 4px → 0, as better-ui prescribes. */
function CopyButton({ text, className }: { text?: string; className?: string }) {
  const [done, setDone] = React.useState(false);
  const icon = "absolute size-3.5 transition-[transform,opacity,filter] duration-300 ease-[cubic-bezier(0.2,0,0,1)]";
  return (
    <Button
      variant="outline"
      size="sm"
      className={cn("h-7 gap-1.5 text-xs", className)}
      onClick={() => {
        navigator.clipboard.writeText(text || "");
        setDone(true);
        setTimeout(() => setDone(false), 1400);
      }}
    >
      <span className="relative grid size-3.5 place-items-center" aria-hidden>
        <Copy className={cn(icon, done ? "scale-25 opacity-0 blur-[4px]" : "scale-100 opacity-100 blur-none")} />
        <Check className={cn(icon, done ? "scale-100 opacity-100 blur-none" : "scale-25 opacity-0 blur-[4px]")} />
      </span>
      <span aria-live="polite">{done ? "Copied" : "Copy"}</span>
    </Button>
  );
}
