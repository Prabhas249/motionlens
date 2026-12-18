# motionlens-mcp

MCP server for [MotionLens](https://motionlens.dev) — give your coding agent eyes
for motion.

Your agent can write the component. It still guesses the animation. This server
gives it the real numbers: what moves, when, for how long, with which easing.

```
you:    copy the hero animation from https://linear.app
agent:  [calls measure_url] → exact durations, easings and staggers → writes it
you:    now check mine on localhost:3000 matches
agent:  [calls compare_urls] → "duration 700ms vs your 400ms, easing differs" → fixes it
```

## Install

No account needed. With no key at all you get `measure_url` and `compare_urls`.

```bash
claude mcp add motionlens -- npx -y motionlens-mcp
```

To analyze **videos** as well, add your own model key. A free Gemini key from
[AI Studio](https://aistudio.google.com) works, within its small daily limit:

```bash
claude mcp add motionlens --env GEMINI_API_KEY=your_key -- npx -y motionlens-mcp
```

Cursor, Claude Desktop and other stdio clients:

```json
{
  "mcpServers": {
    "motionlens": {
      "command": "npx",
      "args": ["-y", "motionlens-mcp"],
      "env": { "GEMINI_API_KEY": "your_key" }
    }
  }
}
```

Node 20+. Pages open in your own Chrome, headless and with a clean profile. If
Chrome isn't installed, a small headless build is downloaded on first use.

## Tools

| Tool | Needs | What you get |
| --- | --- | --- |
| `measure_url` | nothing | Exact duration, easing, start, stagger and from → to for everything that animates on a page |
| `compare_urls` | nothing | Measures a reference page and yours the same way, and lists every difference in start, duration, easing, stagger and values |
| `analyze_url` | a key | The same, plus a full description, storyboard images and code |
| `analyze_video` | a key | The description, storyboard and code from a recording on disk (mp4, mov, webm) |

The URL tools work with `localhost` and take `interaction` (`load`, `scroll`,
`hover` or `click`), `selector`, `seconds` and `viewport`.

The analyze tools also take `mode` (`standard` up to 30s, `precision` up to 10s),
`framework` (Framer Motion, CSS, GSAP, Tailwind, React Native, or `none` for the
spec alone), `focus`, `include_storyboard` and `save_dir` (default
`./motionlens-output`). Full results are written to files.

## Environment

| Variable | Notes |
| --- | --- |
| `GEMINI_API_KEY` or `ANTHROPIC_API_KEY` | Runs the analysis on this machine with your key. |
| `OPENAI_API_KEY` or `OPENROUTER_API_KEY` | Same, and also set `MOTIONLENS_MODELS`. |
| `MOTIONLENS_MODELS` | Models to try, in order: `gemini-…`, `claude-…`, `openai/<model>`, `openrouter/<vendor>/<model>`. |
| `MOTIONLENS_API_KEY` | Uses the hosted engine and your [MotionLens](https://motionlens.dev/settings) credits instead. Wins if both are set. |
| `MOTIONLENS_API_URL` | Your own deployment of the hosted engine. |
| `CHROME_PATH` | A specific Chrome or Chromium to use. |

## Where your data goes

- `measure_url` and `compare_urls`: nowhere. The browser loads the page; nothing else leaves your machine.
- With your own model key: the clip and frames go to that model provider, and not to MotionLens.
- With a MotionLens key: the clip goes to motionlens.dev.
- No telemetry.

## Limits

- Measured values cover CSS animations and transitions, the Web Animations API, and
  libraries that write inline styles, such as GSAP. For those libraries the easing
  is the closest fit, marked `≈`.
- Canvas, WebGL and video can't be measured, only estimated with `analyze_url`.
- Timings from a video are estimates and tend to read short. Use a URL when you can.

## Links

- Documentation: https://motionlens.dev/docs
- API reference: https://motionlens.dev/api-reference
- Source (MIT): https://github.com/Prabhas249/motionlens
- Issues: https://github.com/Prabhas249/motionlens/issues

MIT © Prabhas Raju
