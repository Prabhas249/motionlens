# motionlens-mcp

MCP server for [MotionLens](https://motionlens.dev) — give your coding agent eyes
for motion.

Your agent can write the component. It still guesses the animation. This server
turns a screen recording, or a live URL, into a **Motion Blueprint**: what
triggers the motion, the ordered choreography, per-element from → to values,
durations and easing, storyboard keyframes, and an agent-ready prompt — plus
implementations in Framer Motion, CSS, GSAP and React Native.

```
you:    make this hero animate like the one in ./recording.mp4
agent:  [calls analyze_video] → blueprint + code → pastes the implementation
```

No MotionLens account is needed to read a finished analysis — see the
[gallery](https://motionlens.dev/animations/linear-app-hero-animation) — but the
tools need an API key: **https://motionlens.dev/settings → MCP**.

## Install

The server runs on the hosted engine, so there's nothing to build and no model
key of your own:

```bash
npx -y motionlens-mcp
```

Node 20+. `npx` is enough; a global install also works
(`npm i -g motionlens-mcp`).

### Claude Code

```bash
claude mcp add motionlens --env MOTIONLENS_API_KEY=mlk_your_key -- npx -y motionlens-mcp
```

Everything after `--` is the command Claude Code runs, so the `--env` flag has
to come before it.

### Cursor / Claude Desktop / any stdio client

Add to `~/.cursor/mcp.json` (or the equivalent `mcpServers` block):

```json
{
  "mcpServers": {
    "motionlens": {
      "command": "npx",
      "args": ["-y", "motionlens-mcp"],
      "env": { "MOTIONLENS_API_KEY": "mlk_your_key" }
    }
  }
}
```

### Prefer no install at all?

MotionLens also runs as a **hosted HTTP MCP server** — same tools, nothing
downloaded:

```bash
claude mcp add --transport http motionlens https://motionlens.dev/api/mcp \
  --header "Authorization: Bearer mlk_your_key"
```

## Tools

| Tool | Input | What you get |
| --- | --- | --- |
| `analyze_video` | `path` — a clip **on disk** (mp4/mov/webm, ≤ 30s) | Blueprint + generated code, written to files |
| `analyze_url` | `url`, optional `interaction` (`load` \| `scroll`), `seconds` | Records the live page in headless Chromium, then analyses the recording |

Both accept `mode` (`standard` up to 30s, or `precision` for one short
interaction), `framework` (Framer Motion / CSS / GSAP / Tailwind),
`include_storyboard`, and `save_dir` (default `./motionlens-output`).

This local package is the one that can read a file you already have. The hosted
HTTP server covers `https://` URLs. Both write the blueprint and code to files
instead of dumping them into the context window — a Precision blueprint plus code
is easily 15k tokens.

## Environment

| Variable | Default | Notes |
| --- | --- | --- |
| `MOTIONLENS_API_KEY` | — | **Required.** `mlk_…` from the dashboard; revocable per key. |
| `MOTIONLENS_API_URL` | `https://motionlens.dev` | Point at `http://localhost:3000` when self-hosting. |

`analyze_url` needs Chromium. It isn't downloaded at install time (that would be
a 150MB surprise); the first call that needs it installs it via
`npx playwright install chromium`, or you can run that yourself up front.

## Limits and honesty

- A blueprint describes what is **visible**. Spring stiffness, exact bezier
  handles and hover-only states are inferred, not measured — the codegen says so
  where it guesses.
- Credits are per analysis (2 standard, 3 precision). Free accounts start with 5.
- Network calls go to the engine you configure; the package ships no telemetry.

## Links

- Documentation: https://motionlens.dev/docs
- API reference: https://motionlens.dev/api-reference
- Source (MIT): https://github.com/Prabhas249/motionlens
- Issues: https://github.com/Prabhas249/motionlens/issues

MIT © Prabhas Raju
