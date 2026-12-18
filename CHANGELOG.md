# Changelog

Notable changes to MotionLens. Dates are the date a change landed on `main`.

## Unreleased

### Added

- `compare_urls` in the npm tool: checks that your animation matches a reference page and lists every difference. No key needed.
- Live preview: generated code plays in a sandboxed frame, in the dashboard and the public gallery, with a Replay button.
- `motionlens-mcp@1.1.0`: runs on your machine with your own model key and no account. New `measure_url` reads exact animation values with no key at all, `localhost` included.
- URL analyses read real durations, easings, delays and staggers from the running page, and can film scroll, hover, click and a mobile viewport (#15).
- Engine v2: newer models, fallbacks, and optional Claude, OpenAI and OpenRouter support (#14).
- Every motion has a start time, duration and bezier (#14), shown as a timeline in the dashboard.
- Export an analysis as Markdown or JSON, and timestamps under storyboard frames.
- React Native code generation (#16).
- `npm run bench` scores any model against clips with known timings, and `npm test` runs in CI.

### Fixed

- "Regenerate" now writes new code instead of showing the saved copy again, and keeps the old version if it fails.
- Code generation errors are shown as errors, not inside the code box.
- Pages where everything fades in from invisible were filmed too late and lost their entrance.
- Storyboard corrections were never saved in production (#13).
- Account deletion now removes every stored file of that user (#13).
- Precision's mechanic check was cut off by its own output limit (#14).
- A busy or hanging model no longer ends the run without a refund (#14).

### Docs

- README quick start, Cursor/Claude Desktop config, contributing section; CONTRIBUTING first-PR guide; Code of Conduct.

## v1.0.1 — 2026-12-14

### Fixed

- `motionlens-mcp@1.0.1`: local clips are now staged in R2 via a presigned upload
  and analysed by `clipKey`. 1.0.0 posted raw video and failed with 400 (`953d843`).
- `/api/analyze` returned an HTML 500 in production because `sharp` was imported
  at module scope; it is now loaded on demand and traced into the function
  (`65f3d4e`, `fec9a5e`).
- `/docs` 404 caused by an unanchored `.vercelignore` entry (`07b2604`).

### Added

- `GET /api/health` reports engine native dependencies (`79539e3`).
- Scoped API keys accepted on `/api/generate-code` and `/api/clip-upload-url`.
- CI now builds the `mcp/` package on every PR.

### Housekeeping

- Removed stray local files (`package.json.bak`, a demo HTML, local agent tooling)
  from the repo.

## v1.0.0 — 2026-12-14

First tagged release: the product that runs at [motionlens.dev](https://motionlens.dev),
with the engine and API surface published for inspection.

### The blueprint

- Two analysis modes: **Standard** (annotated pass, up to 30s) and **Precision**
  (deep multi-pass read of one short interaction, up to 10s).
- Output: summary, trigger, beat-by-beat choreography, per-element from/to values,
  durations and easing, storyboard keyframes with annotations, blind spots, and an
  agent-ready prompt.
- Generated implementations for **Framer Motion, CSS, GSAP and React Native**, with
  per-framework refine.
- Corrections: drag a wrong annotation to where it belongs; the pair is stored and
  feeds the compounding dataset.

### Agents

- Hosted **MCP server** at `/api/mcp` (`analyze_video`, `analyze_url`) with API-key
  auth — no install, works in Claude Code, Cursor and any MCP client.
- `analyze_url` records a live page in headless Chromium, then analyses the
  recording.
- MCP writes the full blueprint and code to files, so long outputs don't truncate in
  the agent's context.

### Product

- Accounts, credits and history on Supabase; API keys with per-key usage.
- Paid plans through Dodo Payments, with a webhook that keeps plan and credits in
  sync and retries rather than dropping events.
- Public gallery of real analyses, each with its own page, plus a blog and
  `llms.txt` for answer engines.

### Security

- `lib/safe-url.ts`: every user-supplied URL is resolved and refused unless it is a
  public address; redirects are re-checked; bodies are capped.
- The recording browser blocks non-public origins, including page subresources.
- Object keys are validated for traversal and scoped to their owner.
- `chat`, `generate-code` and `corrections` require a session; corrections bodies
  are capped.
- Account deletion removes stored media from R2, not just the database rows.

### Design

- One motion system for site and app (`styles/motion.css`): easing tokens that
  mirror `lib/ease.ts`, a shared press state, and a reduced-motion baseline.
- The hero CTA's pixel arrow runs as CSS keyframes instead of a 100ms React interval.
- Theme switching snaps instead of smearing; transitions name the properties they
  animate.

## Earlier — June to July 2026

- Engine v1: frame extraction, motion energy, scene detection, Gemini vision pass,
  blueprint schema, codegen.
- Dashboard v1: upload → analyse → blueprint view → code, with history.
- Marketing site: examples marquee, pricing, FAQ, SEO metadata, OG images,
  sitemap/robots, GA4.
- Performance pass on the landing page: below-the-fold code splitting, hero LCP work,
  storyboard frames converted to WebP (−550KB).
