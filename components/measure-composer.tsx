"use client";

import * as React from "react";
import { AlertCircle, ArrowRight, FileVideo, X } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import type { Mode } from "@/components/blueprint-view";
import { createClient } from "@/lib/supabase/client";

export type Interaction = "load" | "scroll" | "hover" | "click";
export type Draft = {
  url: string;
  file: File | null;
  interaction: Interaction;
  selector: string;
  viewport: "desktop" | "mobile";
  context: string;
};
export const EMPTY_DRAFT: Draft = { url: "", file: null, interaction: "load", selector: "", viewport: "desktop", context: "" };

// Pages with real, varied motion that load fast. One press fills the field.
const EXAMPLES = ["linear.app", "vercel.com", "stripe.com", "raycast.com"];
const CAP_S: Record<Mode, number> = { standard: 30, annotated: 30, precision: 10 };
const COST: Record<Mode, number> = { standard: 2, annotated: 2, precision: 3 };
// One plain line under the choices, so nobody has to guess what a choice does.
const FILM_HINT: Record<Interaction, string> = {
  load: "Films the first seconds after the page opens: entrances and anything that plays on its own.",
  scroll: "Scrolls slowly down the page and catches what reveals on the way.",
  hover: "Moves the pointer onto one element and holds it there.",
  click: "Clicks one element and films what follows.",
};

function readDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    const done = (d: number | null) => {
      URL.revokeObjectURL(url);
      resolve(d);
    };
    v.onloadedmetadata = () => done(isFinite(v.duration) ? v.duration : null);
    v.onerror = () => done(null);
    v.src = url;
  });
}

/** A row of choices that behaves like radio buttons: arrow keys move, one is always picked. */
function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const move = (i: number) => {
    const next = (i + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full bg-muted p-0.5">
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
              if (step) {
                e.preventDefault();
                move(i + step);
              }
            }}
            className={cn(
              "h-8 rounded-full px-3 text-[13px] transition-[background-color,color,box-shadow] duration-150 ease-out",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              on
                ? "bg-background text-foreground shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.12)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.08)]"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** True once we know a real account is signed in. Runs without one are free, so they see no price. */
function useHasAccount() {
  const [has, setHas] = React.useState(false);
  React.useEffect(() => {
    const supabase = createClient();
    const read = (u: { is_anonymous?: boolean } | null) => setHas(!!u && !u.is_anonymous);
    supabase.auth.getUser().then(({ data }) => read(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => read(session?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  return has;
}

export function MeasureComposer({
  draft,
  setDraft,
  mode,
  setMode,
  error,
  onMeasureUrl,
  onAnalyzeFile,
}: {
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  mode: Mode;
  setMode: (m: Mode) => void;
  error: string;
  onMeasureUrl: (d: Draft) => void;
  onAnalyzeFile: (file: File, context: string) => void;
}) {
  const hasAccount = useHasAccount();
  const [dragging, setDragging] = React.useState(false);
  const [localError, setLocalError] = React.useState("");
  const [noteOpen, setNoteOpen] = React.useState(!!draft.context);
  const dragDepth = React.useRef(0);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const urlRef = React.useRef<HTMLInputElement>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const needsSelector = draft.interaction === "hover" || draft.interaction === "click";

  React.useEffect(() => {
    urlRef.current?.focus();
  }, []);

  function acceptFile(f: File | undefined | null) {
    if (!f) return;
    if (!f.type.startsWith("video/")) {
      setLocalError("That isn't a video. Drop an mp4, mov or webm.");
      return;
    }
    setLocalError("");
    setDraft((d) => ({ ...d, file: f }));
  }

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    setLocalError("");
    if (draft.file) {
      const dur = await readDuration(draft.file);
      const cap = CAP_S[mode];
      if (dur !== null && dur > cap + 0.5) {
        setLocalError(`This clip is ${Math.round(dur)}s. ${mode === "precision" ? "Precision" : "Standard"} takes up to ${cap}s, so trim it first.`);
        return;
      }
      onAnalyzeFile(draft.file, draft.context);
      return;
    }
    if (!draft.url.trim()) {
      setLocalError("Paste a page address, or drop a recording.");
      urlRef.current?.focus();
      return;
    }
    if (needsSelector && !draft.selector.trim()) {
      setLocalError(`Say which element to ${draft.interaction}, e.g. a.button or #hero-card.`);
      return;
    }
    onMeasureUrl(draft);
  }

  const shown = localError || error;

  return (
    <div
      className="relative flex h-full flex-col items-center overflow-y-auto px-6 py-[clamp(32px,9vh,96px)]"
      onDragEnter={(e) => {
        e.preventDefault();
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        e.preventDefault();
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        acceptFile(e.dataTransfer.files?.[0]);
      }}
    >
      <form onSubmit={submit} className="w-full max-w-[640px]">
        <BrandMark tile className="mb-6 size-10" />
        <h1 className="text-balance text-[28px] font-medium leading-[1.1] tracking-[-0.03em]">What should we measure?</h1>
        <p className="mt-2 max-w-[52ch] text-pretty text-[15px] leading-[1.55] text-muted-foreground">
          Paste a page and we film it while reading the real durations, easings and delays from the running code.
          Or drop a screen recording of anything. No account needed.
        </p>

        {/* One field: a link, or the dropped file in its place. */}
        <div
          className={cn(
            "mt-7 flex h-14 items-center gap-2 rounded-full border bg-card pr-1.5 pl-5 max-sm:pl-4",
            "transition-[border-color,box-shadow] duration-150 ease-out focus-within:border-ring focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--ring)_25%,transparent)]",
          )}
        >
          {draft.file ? (
            <div className="flex min-w-0 flex-1 items-center gap-2 text-[15px]">
              <FileVideo className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{draft.file.name}</span>
              <button
                type="button"
                aria-label="Remove the recording"
                onClick={() => set("file", null)}
                className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ) : (
            <input
              ref={urlRef}
              value={draft.url}
              onChange={(e) => set("url", e.target.value)}
              inputMode="url"
              autoComplete="url"
              spellCheck={false}
              aria-label="Page address"
              placeholder="Paste a page address"
              className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground/60"
            />
          )}
          <button
            type="submit"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-foreground px-5 text-[14px] max-sm:px-4 font-medium text-background transition-transform duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {draft.file ? "Analyze" : "Measure"}
            {hasAccount && <span className="font-mono text-[12px] tabular-nums opacity-60 max-sm:hidden">{COST[mode]} cr</span>}
            <ArrowRight className="size-4" />
          </button>
        </div>

        {!draft.file && (
          <div className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-1 pl-5 text-[13px] text-muted-foreground">
            <span className="mr-1">Try</span>
            {EXAMPLES.map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => {
                  set("url", x);
                  urlRef.current?.focus();
                }}
                className="rounded-full px-2 py-1 font-mono text-[12px] text-foreground/80 transition-[background-color,color] duration-150 hover:bg-muted hover:text-foreground"
              >
                {x}
              </button>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2">
          {!draft.file && (
            <>
              <Segmented
                label="What to film"
                value={draft.interaction}
                onChange={(v) => set("interaction", v)}
                options={[
                  { value: "load", label: "Page load" },
                  { value: "scroll", label: "Scroll" },
                  { value: "hover", label: "Hover" },
                  { value: "click", label: "Click" },
                ]}
              />
              <Segmented
                label="Screen size"
                value={draft.viewport}
                onChange={(v) => set("viewport", v)}
                options={[
                  { value: "desktop", label: "Desktop" },
                  { value: "mobile", label: "Phone" },
                ]}
              />
            </>
          )}
          <Segmented
            label="Depth"
            value={mode === "precision" ? "precision" : "annotated"}
            onChange={(v) => setMode(v as Mode)}
            options={[
              { value: "annotated", label: "Standard" },
              { value: "precision", label: "Precision" },
            ]}
          />
        </div>

        <p className="mt-3 text-[13px] leading-[1.5] text-muted-foreground">
          {draft.file
            ? `A model watches the film frame by frame. ${mode === "precision" ? "Precision takes an extra pass on geometry, for clips up to 10s." : "Timings are careful estimates."}`
            : `${FILM_HINT[draft.interaction]} ${draft.viewport === "mobile" ? "At 390×844." : "At 1440×900."}`}
        </p>

        {needsSelector && !draft.file && (
          <input
            value={draft.selector}
            onChange={(e) => set("selector", e.target.value)}
            spellCheck={false}
            aria-label={`Element to ${draft.interaction}`}
            placeholder={`Element to ${draft.interaction}, e.g. nav a:first-child`}
            className="mt-3 h-10 w-full rounded-xl border bg-card px-4 font-mono text-[13px] outline-none transition-[border-color] duration-150 placeholder:text-muted-foreground/60 focus:border-ring"
          />
        )}

        {noteOpen ? (
          <textarea
            value={draft.context}
            onChange={(e) => set("context", e.target.value)}
            maxLength={500}
            rows={2}
            autoFocus
            aria-label="What to focus on"
            placeholder="What to focus on, e.g. only the hero cards, ignore the nav"
            className="mt-3 w-full resize-none rounded-xl border bg-card px-4 py-3 text-[14px] leading-[1.5] outline-none transition-[border-color] duration-150 placeholder:text-muted-foreground/60 focus:border-ring"
          />
        ) : (
          <button
            type="button"
            onClick={() => setNoteOpen(true)}
            className="mt-2 text-[13px] text-muted-foreground underline-offset-4 transition-[color] duration-150 hover:text-foreground hover:underline"
          >
            Add a note on what to focus on
          </button>
        )}

        {shown && (
          <p role="alert" className="mt-4 flex items-start gap-2 text-[13px] leading-[1.5] text-red-400">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {shown}
              {/sign in/i.test(shown) && (
                <>
                  {" "}
                  <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
                    Sign in
                  </Link>
                </>
              )}
            </span>
          </p>
        )}

        <div className="mt-10 flex items-center gap-3 text-[12px] text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className={cn(
            "mt-4 flex w-full flex-col items-center gap-1 rounded-2xl border border-dashed px-6 py-7 text-center",
            "transition-[border-color,background-color] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            dragging ? "border-primary bg-primary/5" : "hover:border-foreground/30 hover:bg-muted/40",
          )}
        >
          <span className="text-[14px] font-medium">Drop a screen recording</span>
          <span className="text-[13px] text-muted-foreground">mp4, mov or webm. Up to {CAP_S[mode]}s. Timings are estimated from the film.</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={(e) => {
            acceptFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </form>
    </div>
  );
}
