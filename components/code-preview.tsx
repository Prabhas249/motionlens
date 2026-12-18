"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import { buildPreview, type Preview } from "@/lib/preview";

// Generated pages are laid out for a real screen, so they run at this size and are scaled to fit.
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };

/** Plays generated code in an isolated frame. `poster` (a storyboard frame) decides desktop or phone shape. */
export function CodePreview({ code, poster }: { code: string; poster?: string }) {
  const [preview, setPreview] = React.useState<Preview | null>(null);
  const [error, setError] = React.useState("");
  const [run, setRun] = React.useState(0);
  const [size, setSize] = React.useState(DESKTOP);
  const [boxWidth, setBoxWidth] = React.useState(0);
  const box = React.useRef<HTMLDivElement>(null);
  const frame = React.useRef<HTMLIFrameElement>(null);

  React.useEffect(() => {
    let live = true;
    setPreview(null);
    setError("");
    buildPreview(code, window.location.origin)
      .catch((): Preview => ({ reason: "The preview couldn't load. Refresh the page to try again." }))
      .then((p) => live && setPreview(p));
    return () => {
      live = false;
    };
  }, [code]);

  React.useEffect(() => {
    if (!poster) return setSize(DESKTOP);
    const img = new Image();
    img.onload = () => setSize(img.naturalHeight > img.naturalWidth ? PHONE : DESKTOP);
    img.src = poster;
    return () => {
      img.onload = null;
    };
  }, [poster]);

  React.useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => setBoxWidth(entry.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const message = e.data?.motionlensPreview;
      if (e.source === frame.current?.contentWindow && typeof message === "string") setError(message.slice(0, 200));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const playable = preview && "html" in preview;
  const scale = Math.min(boxWidth / size.width, 520 / size.height);

  return (
    <div ref={box} className="space-y-2">
      {playable && boxWidth > 0 && (
        <div
          className="relative mx-auto overflow-hidden rounded-lg border bg-white"
          style={{ width: size.width * scale, height: size.height * scale }}
        >
          <iframe
            key={run}
            ref={frame}
            title="Live preview of the generated code"
            sandbox="allow-scripts"
            srcDoc={preview.html}
            className="origin-top-left border-0"
            style={{ ...size, transform: `scale(${scale})` }}
          />
        </div>
      )}
      <div className="flex min-h-7 items-center justify-between gap-3 text-xs text-muted-foreground">
        <p>
          {preview && "reason" in preview
            ? preview.reason
            : error
              ? `The preview hit an error: ${error}`
              : "Runs the code below in an isolated frame."}
        </p>
        {playable && (
          <button
            type="button"
            onClick={() => {
              setError("");
              setRun((n) => n + 1);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 transition-colors duration-150 hover:text-foreground"
          >
            <RotateCcw className="size-3.5" /> Replay
          </button>
        )}
      </div>
    </div>
  );
}
