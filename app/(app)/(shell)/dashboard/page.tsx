"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { EMPTY_DRAFT, MeasureComposer, type Draft } from "@/components/measure-composer"
import { RunStatus, type Step } from "@/components/run-status"
import { MeasuredTable } from "@/components/measured-table"
import { toMarkdown } from "@/lib/blueprint-export"
import type { MeasuredMotion } from "@/lib/engine/types"
import { getLocal, isLocalId, newLocalId, putLocal } from "@/lib/local-history"
import {
  BlueprintView,
  type Blueprint,
  type Frame,
  type Mode,
} from "@/components/blueprint-view"
import { CopilotChat } from "@/components/copilot-chat"

// PUT a file to a presigned URL, reporting upload progress.
function putWithProgress(
  url: string,
  file: File,
  onProgress: (p: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", url)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`upload ${xhr.status}`))
    xhr.onerror = () => reject(new Error("network"))
    xhr.send(file)
  })
}

export default function Page() {
  const [blueprint, setBlueprint] = useState<Blueprint | null>(null)
  const [frames, setFrames] = useState<Frame[]>([])
  const [mode, setMode] = useState<Mode>("annotated")
  // Mode of the DISPLAYED result — snapshotted when a run starts / a saved
  // analysis loads. Flipping the input selector must not restyle the result.
  const [viewMode, setViewMode] = useState<Mode>("annotated")
  const [phase, setPhase] = useState<"idle" | "recording" | "uploading" | "analyzing" | "error">("idle")
  // The composer's contents live here so they survive a run and come back after an error.
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  // What the current run is working on, for the status screen.
  const [run, setRun] = useState<{ kind: "url" | "file"; name: string; measured?: number; waiting?: number; seconds?: number } | null>(null)
  // Exact timings from the page arrive with the film, long before the blueprint: show them at once.
  const [liveMeasured, setLiveMeasured] = useState<MeasuredMotion[]>([])
  const [copiedTimings, setCopiedTimings] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState("")
  const [storyboardLoading, setStoryboardLoading] = useState(false)
  const [clipUrl, setClipUrl] = useState<string | null>(null)
  const [analysisId, setAnalysisId] = useState<string | null>(null)
  const [cached, setCached] = useState(false)
  const [savedCode, setSavedCode] = useState<Record<string, string>>({})
  // A saved analysis is being fetched: show a quiet blank, not the composer, so nothing flashes.
  const [opening, setOpening] = useState(false)

  // Run token: every new run/load/reset bumps it and aborts the in-flight
  // stream, and every async continuation checks it before touching state — so
  // a stale history fetch or a still-streaming analysis can never clobber a
  // newer view (the classic "clicked another item mid-run" races).
  const runRef = useRef(0)
  const xhrRef = useRef<XMLHttpRequest | null>(null)
  // Synchronous double-submit guard (two Analyze clicks in one tick would both
  // see phase === "idle" and each burn a credit).
  const startingRef = useRef(false)
  const beginRun = useCallback(() => {
    runRef.current += 1
    xhrRef.current?.abort()
    xhrRef.current = null
    startingRef.current = false
    return runRef.current
  }, [])

  // Reflect the open analysis in the URL + sidebar highlight (deep-linkable).
  const markActive = useCallback((id: string) => {
    window.history.replaceState(null, "", `/dashboard?a=${id}`)
    window.dispatchEvent(new CustomEvent("analysis-active", { detail: { id } }))
  }, [])

  // Load a saved analysis into the view — no page reload, so no flicker.
  // Progressive: the small blueprint renders IMMEDIATELY; the multi-MB
  // storyboard streams straight from R2 (presigned framesUrl) and fills in.
  const loadAnalysis = useCallback(async (id: string) => {
    const run = beginRun()
    setOpening(true)
    setBlueprint(null) // instant feedback: the view resets while it loads
    setFrames([])
    setClipUrl(null)
    setError("")
    setPhase("idle")
    if (isLocalId(id)) {
      // A run made without an account: it lives in this browser.
      const saved = await getLocal(id)
      if (runRef.current !== run) return
      setOpening(false)
      if (!saved?.blueprint) {
        setError("That run isn't saved in this browser any more.")
        setPhase("error")
        return
      }
      setBlueprint(saved.blueprint as Blueprint)
      if (saved.mode === "annotated" || saved.mode === "precision") {
        setViewMode(saved.mode as Mode)
        setMode(saved.mode as Mode)
      }
      setFrames(Array.isArray(saved.frames) ? (saved.frames as Frame[]) : [])
      setStoryboardLoading(false)
      setAnalysisId(id)
      setCached(false)
      setSavedCode(saved.code ?? {})
      return
    }
    try {
      const r = await fetch(`/api/history/${id}`, { cache: "no-store" })
      if (runRef.current !== run) return
      const data = r.ok ? await r.json() : null
      if (runRef.current !== run) return
      if (!data?.blueprint) throw new Error("missing")
      setBlueprint(data.blueprint as Blueprint)
      if (data.mode) {
        setViewMode(data.mode as Mode)
        // the input selector only offers the live modes — an old "standard"
        // analysis renders fine but must not leave the selector on a dead value
        if (data.mode === "annotated" || data.mode === "precision") setMode(data.mode as Mode)
      }
      setClipUrl(typeof data.clipUrl === "string" ? data.clipUrl : null)
      setAnalysisId(data.id ?? id)
      setCached(false)
      setSavedCode(data.code && typeof data.code === "object" ? data.code : {})
      setError("")
      setPhase("idle")
      setOpening(false)
      if (typeof data.framesUrl === "string") {
        setStoryboardLoading(true)
        fetch(data.framesUrl)
          .then((fr) => (fr.ok ? fr.json() : []))
          .then((frames) => {
            if (runRef.current !== run) return
            setFrames(Array.isArray(frames) ? (frames as Frame[]) : [])
            setStoryboardLoading(false)
          })
          .catch(() => {
            if (runRef.current === run) setStoryboardLoading(false)
          })
      } else {
        setStoryboardLoading(false)
      }
    } catch {
      if (runRef.current !== run) return
      setOpening(false)
      setError("Couldn't open that analysis. It may have been deleted.")
      setPhase("error")
    }
  }, [beginRun])

  // Open from a deep link (?a=<id>) and from sidebar clicks (a custom event, so
  // there's no navigation → no flicker and the history list doesn't reload).
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("a")
    if (id) void loadAnalysis(id)
    const onLoad = (e: Event) => {
      const detail = (e as CustomEvent<{ id?: string }>).detail
      if (detail?.id) void loadAnalysis(detail.id)
    }
    window.addEventListener("load-analysis", onLoad as EventListener)
    return () => window.removeEventListener("load-analysis", onLoad as EventListener)
  }, [loadAnalysis])

  const busy = phase === "recording" || phase === "uploading" || phase === "analyzing"

  // Film a live page on the server, then analyze that film with the timings read from the page.
  async function measureUrl(d: Draft) {
    if (startingRef.current || busy) return
    const token = beginRun()
    startingRef.current = true
    setOpening(false)
    const host = d.url.trim().replace(/^https?:\/\//, "").replace(/\/$/, "")
    const seconds = mode === "precision" ? 6 : 8
    setBlueprint(null)
    setFrames([])
    setClipUrl(null)
    setAnalysisId(null)
    setCached(false)
    setSavedCode({})
    setError("")
    setStoryboardLoading(false)
    setViewMode(mode)
    setRun({ kind: "url", name: host, seconds })
    setLiveMeasured([])
    setCopiedTimings(false)
    setPhase("recording")
    try {
      const r = await fetch("/api/record-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: d.url,
          interaction: d.interaction,
          selector: d.selector.trim() || undefined,
          viewport: d.viewport,
          seconds,
        }),
      })
      const data = await r.json().catch(() => ({}))
      if (runRef.current !== token) return
      if (!r.ok || !data.clipKey) throw new Error(data.error || "The page couldn't be filmed. Please try again.")
      const measured = (Array.isArray(data.measured) ? data.measured : []) as MeasuredMotion[]
      const waiting = typeof data.waiting === "number" ? data.waiting : 0
      setRun({ kind: "url", name: host, seconds, measured: measured.length, waiting })
      setLiveMeasured(measured)
      let shot: File | null = null
      if (typeof data.screenshot === "string") {
        const blob = await (await fetch(data.screenshot)).blob()
        shot = new File([blob], "final.jpg", { type: "image/jpeg" })
      }
      if (runRef.current !== token) return
      startingRef.current = false
      void analyzeKey(data.clipKey, d.context, shot, measured, token)
    } catch (e) {
      if (runRef.current !== token) return
      startingRef.current = false
      setError(e instanceof Error ? e.message : "The page couldn't be filmed. Please try again.")
      setPhase("error")
    }
  }

  async function analyze(file: File, context: string, screenshot?: File | null) {
    if (startingRef.current || busy) return // double-submit guard
    if (!file.type.startsWith("video/")) {
      setError("Please choose a video file (mp4, mov, webm).")
      setPhase("error")
      return
    }
    const run = beginRun()
    startingRef.current = true
    setOpening(false)
    setRun({ kind: "file", name: file.name })
    setBlueprint(null)
    setFrames([])
    setClipUrl(null)
    setAnalysisId(null)
    setCached(false)
    setSavedCode({})
    setProgress(0)
    setError("")
    setStoryboardLoading(false)
    setViewMode(mode)
    setPhase("uploading")

    // 1) Presigned upload straight to R2 — no size limit, real upload progress.
    let clipKey: string
    try {
      const r = await fetch("/api/clip-upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name }),
      })
      const d = await r.json()
      if (!r.ok || !d.url || !d.key) throw new Error(d.error || "no url")
      clipKey = d.key
      if (runRef.current !== run) return
      await putWithProgress(d.url, file, (p) => {
        if (runRef.current === run) setProgress(p)
      })
    } catch {
      if (runRef.current !== run) return
      startingRef.current = false
      setError("Upload failed — please try again.")
      setPhase("error")
      return
    }
    if (runRef.current !== run) return
    startingRef.current = false
    await analyzeKey(clipKey, context, screenshot ?? null, [], run)
  }

  // 2) Analyze a staged clip by key: tiny body, streams the NDJSON result back.
  async function analyzeKey(clipKey: string, context: string, screenshot: File | null, measured: MeasuredMotion[], run: number) {
    if (runRef.current !== run) return
    startingRef.current = true
    setPhase("analyzing")
    const form = new FormData()
    form.set("clipKey", clipKey)
    form.set("mode", mode)
    if (context.trim()) form.set("context", context.trim())
    if (screenshot) form.set("screenshot", screenshot)
    if (measured.length) form.set("measured", JSON.stringify(measured))

    const xhr = new XMLHttpRequest()
    xhrRef.current = xhr
    xhr.open("POST", "/api/analyze")
    // Read the NDJSON stream incrementally: {type:"blueprint"} arrives first → show it;
    // {type:"frames"} arrives after → fill in the storyboard.
    let handled = 0
    let gotBlueprint = false
    // Without an account the server keeps nothing: the run is saved in this browser.
    let localId: string | null = null
    const pump = () => {
      if (runRef.current !== run || xhr.status >= 400) return
      const parts = xhr.responseText.split("\n")
      for (let i = handled; i < parts.length - 1; i++) {
        const line = parts[i].trim()
        if (!line) continue
        try {
          const msg = JSON.parse(line)
          if (msg.type === "blueprint") {
            gotBlueprint = true
            startingRef.current = false
            setBlueprint(msg.blueprint as Blueprint)
            setFrames([])
            setStoryboardLoading(true)
            setPhase("idle")
            let id = typeof msg.analysisId === "string" ? msg.analysisId : null
            if (!id) {
              localId = id = newLocalId()
              const summary = typeof msg.blueprint?.summary === "string" ? msg.blueprint.summary.trim() : ""
              void putLocal({
                id,
                title: (summary || "Untitled analysis").slice(0, 90),
                mode: typeof msg.mode === "string" ? msg.mode : mode,
                created_at: new Date().toISOString(),
                blueprint: msg.blueprint,
              })
            }
            setAnalysisId(id)
            setCached(msg.cached === true)
            setSavedCode({})
            if (id) markActive(id) // deep-linkable + sidebar highlight
            // credits were just spent — refresh the credits badge + history
            window.dispatchEvent(new Event("credits-updated"))
          } else if (msg.type === "frames") {
            setFrames(Array.isArray(msg.frames) ? msg.frames : [])
            setStoryboardLoading(false)
            if (localId && Array.isArray(msg.frames)) void putLocal({ id: localId, frames: msg.frames })
          }
        } catch {}
      }
      handled = parts.length - 1
    }
    xhr.onprogress = pump
    xhr.onload = () => {
      if (runRef.current !== run) return
      startingRef.current = false
      if (xhr.status >= 400) {
        try {
          setError(JSON.parse(xhr.responseText)?.error || `Error ${xhr.status}`)
        } catch {
          setError(`Error ${xhr.status}`)
        }
        setPhase("error")
        // a failed run may have been refunded (or was a no-credit 402) — resync the badge
        window.dispatchEvent(new Event("credits-updated"))
        return
      }
      pump()
      if (!gotBlueprint) {
        setError("Unexpected response from the engine.")
        setPhase("error")
      }
    }
    xhr.onerror = () => {
      if (runRef.current !== run) return
      startingRef.current = false
      setStoryboardLoading(false)
      // If the blueprint already arrived, keep it — only the storyboard was interrupted.
      if (gotBlueprint) return
      setError("Analysis failed — please try again.")
      setPhase("error")
    }
    xhr.send(form)
  }

  // Hand-off from the landing page: /dashboard?url=linear.app starts that run.
  const handedOff = useRef(false)
  useEffect(() => {
    if (handedOff.current) return
    const url = new URLSearchParams(window.location.search).get("url")
    if (!url) return
    handedOff.current = true
    const d = { ...EMPTY_DRAFT, url }
    window.history.replaceState(null, "", "/dashboard")
    queueMicrotask(() => {
      setDraft(d)
      void measureUrl(d)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once, on arrival
  }, [])

  function reset() {
    beginRun() // cancel any in-flight stream so it can't resurrect the view
    setOpening(false)
    setBlueprint(null)
    setFrames([])
    setClipUrl(null)
    setAnalysisId(null)
    setCached(false)
    setSavedCode({})
    setError("")
    setStoryboardLoading(false)
    setRun(null)
    setPhase("idle")
    window.history.replaceState(null, "", "/dashboard")
    window.dispatchEvent(new CustomEvent("analysis-active", { detail: { id: null } }))
  }

  function onCorrection(c: unknown) {
    fetch("/api/corrections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ correction: c, summary: blueprint?.summary, mode }),
    }).catch(() => {})
  }

  // ---- run status: only steps that have really happened are ticked ----
  function steps(): Step[] {
    if (!run) return []
    if (run.kind === "file") {
      return [
        { label: phase === "uploading" ? `Uploading ${run.name}` : `Uploaded ${run.name}`, detail: phase === "uploading" ? `${progress}%` : undefined, state: phase === "uploading" ? "now" : "done" },
        { label: "Watching the clip and writing the blueprint", detail: "Timings from a film are estimates, usually within a frame or two.", state: phase === "analyzing" ? "now" : "next" },
        { label: "Drawing the storyboard", state: "next" },
      ]
    }
    const filmed = phase !== "recording"
    return [
      { label: filmed ? `Opened ${run.name} and filmed ${run.seconds}s` : `Opening ${run.name} and filming it`, state: filmed ? "done" : "now" },
      {
        label: filmed
          ? run.measured
            ? `Read ${run.measured} animation${run.measured === 1 ? "" : "s"} from the running page`
            : "No CSS or script animations found, so timings come from the film"
          : "Reading timings from the running page",
        detail:
          filmed && run.waiting && draft.interaction !== "scroll"
            ? `${run.waiting} more animation${run.waiting === 1 ? " waits" : "s wait"} to be scrolled into view. Measure with Scroll to read ${run.waiting === 1 ? "it" : "them"}.`
            : undefined,
        state: filmed ? "done" : "next",
      },
      { label: "Writing the blueprint", state: phase === "analyzing" ? "now" : "next" },
      { label: "Drawing the storyboard", state: "next" },
    ]
  }

  const composer = (
    <MeasureComposer
      draft={draft}
      setDraft={setDraft}
      mode={mode}
      setMode={setMode}
      error={phase === "error" ? error : ""}
      onMeasureUrl={measureUrl}
      onAnalyzeFile={(file, context) => void analyze(file, context)}
    />
  )

  // Nothing open yet, or a run in flight: one calm column, no side panels.
  if (!blueprint) {
    return (
      <div className="flex h-[calc(100dvh-6rem)] md:h-[calc(100dvh-7rem)]">
        <main className="min-w-0 flex-1 overflow-hidden rounded-xl border bg-card">
          {busy && run && run.kind === "url" && liveMeasured.length > 0 ? (
            <div className="h-full overflow-y-auto">
              <RunStatus
                compact
                title={`Measuring ${run.name}`}
                steps={steps()}
                note={`The blueprint and storyboard usually take ${viewMode === "precision" ? "two to five" : "one to four"} minutes. The exact timings are ready now.`}
              />
              <section className="enter mx-auto w-full max-w-[928px] px-6 pb-10">
                <div className="mb-3 flex items-end justify-between gap-4">
                  <div>
                    <h3 className="text-[15px] font-medium">Measured from the page</h3>
                    <p className="text-[13px] text-muted-foreground">Exact: read from the running code while it played.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(toMarkdown({ summary: `Motion on ${run.name}`, measured: liveMeasured }))
                        .then(() => setCopiedTimings(true), () => {})
                    }}
                    className="h-7 shrink-0 rounded-md border px-2.5 text-[12px] font-medium transition-[background-color,scale] duration-150 ease-out hover:bg-muted active:scale-[0.96]"
                  >
                    {copiedTimings ? "Copied" : "Copy timings"}
                  </button>
                </div>
                <MeasuredTable rows={liveMeasured} />
              </section>
            </div>
          ) : busy && run ? (
            <RunStatus
              title={run.kind === "url" ? `Measuring ${run.name}` : `Analyzing ${run.name}`}
              steps={steps()}
              note={`This usually takes ${viewMode === "precision" ? "two to five" : "one to four"} minutes.`}
            />
          ) : opening ? null : (
            composer
          )}
        </main>
      </div>
    )
  }

  return (
    <>
      {/* Cap to viewport (sticky h-14 header + content padding) so the middle scrolls
          internally and the right column stays fixed instead of the whole page scrolling. */}
      <div className="flex h-[calc(100dvh-6rem)] gap-4 md:h-[calc(100dvh-7rem)]">
        <main className="min-w-0 flex-1 overflow-hidden rounded-xl border bg-card">
          <BlueprintView
            blueprint={blueprint}
            frames={frames}
            mode={viewMode}
            storyboardLoading={storyboardLoading}
            analysisId={analysisId}
            cached={cached}
            savedCode={savedCode}
            onReset={reset}
            onCorrection={onCorrection}
          />
        </main>

        {/* RIGHT — the original clip and the copilot for this analysis */}
        <aside className="hidden w-[360px] shrink-0 flex-col gap-4 min-h-0 lg:flex">
          {clipUrl && (
            <div className="shrink-0 overflow-hidden rounded-xl border bg-card">
              <video src={clipUrl} controls playsInline className="max-h-56 w-full bg-black object-contain" />
            </div>
          )}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border">
            {/* key: opening a different analysis resets the conversation, so the
                copilot never answers about A while B is on screen */}
            <CopilotChat key={analysisId ?? "fresh"} blueprint={blueprint} />
          </div>
        </aside>
      </div>
    </>
  )
}
