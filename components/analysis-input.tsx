"use client";

import * as React from "react";
import { UploadCloud, AlertCircle, Sparkles, ImagePlus } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FilePreview } from "@/components/ui/file-preview";
import { WaveSpinner } from "@/components/ui/wave-spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/motion/tabs";
import type { Mode } from "@/components/blueprint-view";

// The base mode is the annotated pipeline (2cr) but is NAMED "Standard" —
// the internal value stays "annotated" so old saved analyses keep rendering.
const MODES: { value: Mode; label: string }[] = [
  { value: "annotated", label: "Standard" },
  { value: "precision", label: "Precision" },
];

// Per-mode clip caps (seconds) — Precision is deep multi-pass on ONE short
// interaction. The server enforces the same caps; checking here saves the
// user a full upload before finding out. ("standard" only lingers for old
// saved analyses; it can't be selected.)
const CAP_S: Record<Mode, number> = { standard: 30, annotated: 30, precision: 10 };

// Read a video File's duration via metadata (no full decode). Resolves null
// when the browser can't read it — the server check is the backstop then.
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

export function AnalysisInput({
  mode,
  setMode,
  busy,
  phase,
  progress,
  error,
  onAnalyze,
}: {
  mode: Mode;
  setMode: (m: Mode) => void;
  busy: boolean;
  phase: "idle" | "uploading" | "analyzing" | "error";
  progress: number;
  error: string;
  onAnalyze: (file: File, context: string, screenshot?: File | null) => void;
}) {
  const [dragging, setDragging] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [context, setContext] = React.useState("");
  const [screenshot, setScreenshot] = React.useState<File | null>(null);
  const [capError, setCapError] = React.useState("");
  const fileRef = React.useRef<HTMLInputElement>(null);
  const shotRef = React.useRef<HTMLInputElement>(null);
  // dragenter/dragleave fire for every child the pointer crosses, so the
  // boolean used to flicker off while the pointer was still inside the zone.
  const dragDepth = React.useRef(0);

  // One entry point for both the picker and the drop zone: only video gets in,
  // and anything else says why instead of failing at upload time.
  function acceptFile(f: File | undefined | null) {
    if (!f) return;
    if (!f.type.startsWith("video/")) {
      setCapError(`${f.type ? f.type.split("/")[0].toUpperCase() : "That"} files aren't clips — drop an mp4, mov or webm.`);
      return;
    }
    setCapError("");
    setFile(f);
  }

  // object URL for the screenshot thumbnail (created once per file, revoked on change/unmount)
  const shotUrl = React.useMemo(
    () => (screenshot ? URL.createObjectURL(screenshot) : null),
    [screenshot],
  );
  React.useEffect(() => {
    return () => {
      if (shotUrl) URL.revokeObjectURL(shotUrl);
    };
  }, [shotUrl]);

  function clearAll() {
    setFile(null);
    setScreenshot(null);
    setContext("");
    setCapError("");
  }

  async function handleAnalyze() {
    if (!file) return;
    const dur = await readDuration(file);
    const cap = CAP_S[mode];
    if (dur !== null && dur > cap + 0.5) {
      setCapError(
        `${MODES.find((m) => m.value === mode)?.label} caps clips at ${cap}s — this one is ${Math.round(dur)}s. Trim it${mode === "precision" ? " or switch to Standard" : ""}.`,
      );
      return;
    }
    setCapError("");
    onAnalyze(file, context, screenshot);
  }

  // ---- BUSY ----
  if (busy) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-6 text-center">
        <WaveSpinner size="md" />
        <p className="text-sm font-medium">
          {phase === "uploading" ? `Uploading… ${progress}%` : "Analyzing…"}
        </p>
      </div>
    );
  }

  // ---- FILE SELECTED → preview + optional screenshot + context + analyze ----
  if (file) {
    return (
      <div className="space-y-3 rounded-xl border bg-card p-3">
        <FilePreview
          files={[{ id: "clip", name: file.name, type: file.type }]}
          onRemove={clearAll}
        />

        {/* Optional final-frame screenshot → exact colors / sizes / fonts */}
        {screenshot ? (
          <FilePreview
            files={[{ id: "shot", name: screenshot.name, type: screenshot.type, url: shotUrl ?? undefined }]}
            onRemove={() => setScreenshot(null)}
          />
        ) : (
          <button
            type="button"
            onClick={() => shotRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed py-2.5 text-xs text-muted-foreground transition hover:border-foreground/30 hover:text-foreground"
          >
            <ImagePlus className="size-4" /> Add final-frame screenshot — sharper colors &amp; sizes
          </button>
        )}

        <Textarea
          value={context}
          onChange={(e) => setContext(e.target.value)}
          placeholder="Add context (optional) — e.g. “focus on the card hover, ignore the cursor”"
          className="min-h-16 resize-none text-sm"
        />

        <Tabs
          value={mode}
          onValueChange={(v) => {
            setMode(v as Mode);
            setCapError(""); // cap depends on mode — re-judge on next Analyze
          }}
          variant="segment"
          className="w-full"
        >
          <TabsList className="w-full">
            {MODES.map((m) => (
              <TabsTrigger key={m.value} value={m.value} className="flex-1 text-xs">
                {m.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <Button onClick={handleAnalyze} className="w-full gap-1.5">
          <Sparkles className="size-4" /> Analyze
        </Button>

        {(capError || (phase === "error" && error)) && (
          <p className="flex items-center gap-1.5 text-xs text-red-400">
            <AlertCircle className="size-3.5 shrink-0" /> {capError || error}
          </p>
        )}

        <input
          ref={shotRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setScreenshot(f);
            e.target.value = "";
          }}
        />
      </div>
    );
  }

  // ---- EMPTY → dropzone ----
  return (
    <div className="rounded-xl border bg-card p-3">
      <div
        role="button"
        tabIndex={0}
        aria-label="Choose a clip to analyze"
        onClick={() => fileRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileRef.current?.click();
          }
        }}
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
        className={cn(
          "flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed p-6 text-center",
          "transition-[border-color,background-color] duration-150 ease-out",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          dragging
            ? "border-primary bg-primary/5"
            : "hover:border-foreground/30 hover:bg-accent/40",
        )}
      >
        <UploadCloud className="size-6 text-muted-foreground" />
        <p className="text-sm font-medium">Drop a clip to analyze</p>
        <p className="text-xs text-muted-foreground">mp4 · mov · webm — or click</p>
      </div>

      {phase === "error" && error && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-red-400">
          <AlertCircle className="size-3.5 shrink-0" /> {error}
        </p>
      )}

      {capError && (
        <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-red-400">
          <AlertCircle className="size-3.5 shrink-0" /> {capError}
        </p>
      )}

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
    </div>
  );
}
