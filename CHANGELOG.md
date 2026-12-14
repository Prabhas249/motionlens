# Changelog

Notable changes to MotionLens. Dates are the date a change landed on `main`.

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
