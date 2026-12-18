# MotionLens

<img src="docs/images/banner.png" alt="MotionLens — turn UI motion into agent-ready blueprints" width="100%" />

[![Live](https://img.shields.io/badge/live-motionlens.dev-2A48F0?style=flat-square)](https://motionlens.dev)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000?style=flat-square&logo=nextdotjs)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=fff)](https://www.typescriptlang.org)
[![MCP](https://img.shields.io/badge/MCP-server-2A48F0?style=flat-square)](https://modelcontextprotocol.io)
[![npm](https://img.shields.io/npm/v/motionlens-mcp?style=flat-square&color=2A48F0)](https://www.npmjs.com/package/motionlens-mcp)
[![CI](https://github.com/Prabhas249/motionlens/actions/workflows/ci.yml/badge.svg)](https://github.com/Prabhas249/motionlens/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2A48F0?style=flat-square)](LICENSE)

**Your AI agent can build a page. It can't watch an animation.**
Paste a video into Claude Code and nothing happens; ask for "the Linear hero
feel" and the model guesses — wrong duration, wrong easing, wrong order.

MotionLens is the missing eye. Give it a short clip or a live URL and it
returns a **Motion Blueprint**: what moved, in what order, for how long, on
which curve — plus ready-to-paste **Framer Motion, CSS, GSAP and React Native**
code. Your agent reads the blueprint and builds the real thing.

```text
clip.mp4 / URL  ──▶  MotionLens  ──▶  storyboard · timings · easing · code  ──▶  your agent ships it
```

> We don't generate animations. We generate **understanding**.

### Quick start (no key, no account)

```bash
# Claude Code. For Cursor and Claude Desktop, see "Use it from your agent" below.
claude mcp add motionlens -- npx -y motionlens-mcp
```

Then ask your agent:

- *"Measure the animations on https://linear.app with MotionLens."*
  `measure_url` reads every duration, delay, easing and stagger from the running
  page. On linear.app that's 32 animations in about 18 seconds.
- *"Rebuild that hero on localhost:3000, then compare it with linear.app."*
  `compare_urls` lists every difference, so the agent can fix them and compare again.

Both run on your machine with your own Chrome. Nothing is sent anywhere.

For the full blueprint (beat order, canvas and WebGL motion, storyboard, code),
add a model key: `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or
`OPENROUTER_API_KEY`. Or use `MOTIONLENS_API_KEY` from
[motionlens.dev](https://motionlens.dev) → **MCP** for the hosted engine.

Or skip the install and paste a page into [motionlens.dev](https://motionlens.dev). No account needed.

If MotionLens saves you time, a ⭐ helps other developers find it.

---

## See it

<table>
<tr>
<td width="50%"><img src="docs/images/home-hero.png" alt="MotionLens landing page" /></td>
<td width="50%"><img src="docs/images/home-examples.png" alt="Gallery of UI animations decoded into blueprints" /></td>
</tr>
<tr>
<td align="center"><sub>Any clip becomes a blueprint. No manual annotation.</sub></td>
<td align="center"><sub>Real analyses, published as an open gallery.</sub></td>
</tr>
</table>

<img src="docs/images/animation-detail.png" alt="A decoded animation: choreography, storyboard, and code tabs" />

Each analysis is a small, linkable page: the source clip, the choreography beat
by beat, the storyboard frames with annotations, and the implementation in four
frameworks. See one: [Linear's hero animation, decoded](https://motionlens.dev/animations/linear-app-hero-animation).

---

## How it works

| Step | What happens |
| --- | --- |
| **1. Capture** | Upload a clip, or give it a URL — a headless Chromium records the live page. |
| **2. Sample** | ffmpeg extracts keyframes, motion energy and scene cuts; frames are annotated for what actually moved. |
| **3. Read** | A vision model reads the sequence: what moved, in what order, with what curve. |
| **4. Ship** | You get a storyboard, a timeline, a spec, and code for Framer Motion, CSS, GSAP or React Native — plus one prompt an agent can consume whole. |

Two modes: **Standard** (the full annotated read, ~2 credits) and **Precision**
(a deep multi-pass read of one short interaction, ~3 credits).

### What's in a blueprint

```jsonc
{
  "summary": "A staggered card entrance: container fades, then items lift in.",
  "trigger": "on mount",
  "timeline": [{ "t": 0, "element": "card", "opacity": [0, 1], "duration": 420 }],
  "beats": [{ "order": 1, "what": "container fades in", "easing": "ease-out" }],
  "elements": [{ "name": "card", "from": { "y": 12, "opacity": 0 }, "easing": "cubic-bezier(0.23,1,0.32,1)" }],
  "storyboard": [{ "t": 0.2, "caption": "cards begin to lift" }],
  "agentPrompt": "Implement …"
}
```

---

## Use it from your agent (MCP)

Two ways in. The npm package runs on your machine; `measure_url` and
`compare_urls` need no key at all. The hosted endpoint needs nothing installed:

```bash
claude mcp add --transport http motionlens https://motionlens.dev/api/mcp \
  --header "Authorization: Bearer YOUR_API_KEY"
```

For a video on your disk, the hosted endpoint's `upload_clip` returns a one-line
upload command, and `analyze_clip` takes the key it gives you.

Then, in plain language:

```text
> analyze the first 10 seconds of https://feather.computer with MotionLens
  in precision mode, then recreate the hero animation in Framer Motion
```

Cursor and other MCP clients take the same URL and header in `mcp.json`. API
keys are created from **MCP** in the app sidebar; there is also a REST surface
at [`/api/analyze`](https://motionlens.dev/api-reference).

The npm package, with a model key of your own (or `MOTIONLENS_API_KEY` for the
hosted engine and your credits):

```bash
claude mcp add motionlens --env GEMINI_API_KEY=YOUR_KEY -- npx -y motionlens-mcp
```

Cursor (`~/.cursor/mcp.json`) and Claude Desktop (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "motionlens": {
      "command": "npx",
      "args": ["-y", "motionlens-mcp"],
      "env": { "GEMINI_API_KEY": "YOUR_KEY" }
    }
  }
}
```

More options in [`mcp/README.md`](mcp/README.md).

---

## Run it locally

```bash
git clone https://github.com/Prabhas249/motionlens.git
cd motionlens
npm install
cp .env.local.example .env.local   # add GEMINI_API_KEY
npm run dev                        # http://localhost:3000
```

That is enough for the engine and the marketing site. The full app (accounts,
credits, billing, storage) also needs:

| Variable | Used for |
| --- | --- |
| `GEMINI_API_KEY` | Vision analysis ([AI Studio key](https://aistudio.google.com)) |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY` | Optional. Other providers for the same analysis |
| `MOTIONLENS_MODELS` | Optional. Models to try, in order: `gemini-…`, `claude-…`, `openai/<model>`, `openrouter/<vendor>/<model>` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Auth, profiles, analyses, API keys |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Clip + storyboard storage (Cloudflare R2) |
| `DODO_API_KEY`, `DODO_PRODUCT_PRO`, `DODO_PRODUCT_STUDIO`, `DODO_WEBHOOK_SECRET`, `DODO_API_BASE` | Subscriptions and credits |
| `NEXT_PUBLIC_GA_ID` | Optional analytics |

Scripts:

```bash
npm run dev        # dev server
npm run build      # production build
npm run typecheck  # tsc --noEmit (strict)
```

---

## Repo layout

```
app/
  (marketing)/     landing, docs, blog, gallery, changelog
  (app)/           dashboard, analysis, MCP keys, settings, auth
  api/             analyze · generate-code · chat · history · keys · mcp · webhooks
components/        product UI (blueprint view, dropzone, MCP console, chat)
marketing/         marketing-only components, config and sections
lib/               engine plumbing: r2, ffmpeg, supabase, safe-url, record-url
  safe-url.ts      SSRF guard for every URL the server fetches or records
mcp/               standalone MCP client package
docs/              product, pricing and build-plan notes
styles/            shared motion primitives (easings, durations, press states)
```

## Stack

Next.js 16 (App Router, RSC) · TypeScript strict · Tailwind v4 · shadcn/ui ·
motion · Gemini via the Vercel AI SDK · Supabase (auth + Postgres + RLS) ·
Cloudflare R2 · ffmpeg + headless Chromium · Dodo Payments · MCP.

## Roadmap

Tracked as issues — [`good first issue`](https://github.com/Prabhas249/motionlens/labels/good%20first%20issue)
is a real entry point, not decoration:

- [ ] [Gallery filters — framework, motion type, mode](https://github.com/Prabhas249/motionlens/issues/1)
- [ ] [Export a blueprint as Markdown or JSON](https://github.com/Prabhas249/motionlens/issues/2)
- [ ] [Cache identical clips by content hash to cut analysis cost](https://github.com/Prabhas249/motionlens/issues/3)
- [x] [Generated code honours `prefers-reduced-motion` by default](https://github.com/Prabhas249/motionlens/issues/4)
- [ ] [Keyboard nudge for storyboard corrections](https://github.com/Prabhas249/motionlens/issues/5)
- [ ] [REST error codes and a copy-paste `curl` example](https://github.com/Prabhas249/motionlens/issues/6)
- [ ] [Hosted MCP: accept a local file (the npm package already does)](https://github.com/Prabhas249/motionlens/issues/7)
- [ ] [Storyboard: per-frame timestamp and hold duration](https://github.com/Prabhas249/motionlens/issues/8)

## Contributing

Outside contributions are welcome and credited in the [changelog](CHANGELOG.md).
You don't need any service credentials to make a useful first PR:

1. Pick a [`good first issue`](https://github.com/Prabhas249/motionlens/labels/good%20first%20issue) and comment that you're on it.
2. `npm install && npm run typecheck` — that's the same gate CI runs.
3. Open a PR; expect a review within a couple of days.

Questions or ideas: [Discussions](https://github.com/Prabhas249/motionlens/discussions). Details in [CONTRIBUTING.md](CONTRIBUTING.md).

## Status

MotionLens is a live, paid product; this repo is the same codebase, published so
the engine is inspectable. Expect fast-moving work: the gallery is generated
from real analyses, the MCP server is public, and the security model for
outbound URLs and object keys is written down in [`SECURITY.md`](SECURITY.md).

- [Changelog](CHANGELOG.md) · [motionlens.dev/changelog](https://motionlens.dev/changelog)
- [Documentation](https://motionlens.dev/docs)
- [Contributing](CONTRIBUTING.md) · [how the project is distributed](docs/DISTRIBUTION.md)
- Bugs and ideas: [open an issue](https://github.com/Prabhas249/motionlens/issues)

## License

[MIT](LICENSE) for the code in this repository. The hosted service, the
MotionLens name and the brand assets are not part of that grant.
