# Distribution

Stars and signups come from the same place: someone sees a real analysis whose
result they wanted for their own project. Everything here is in service of that
one artifact.

Paste-ready copy for each channel — Show HN, X, Reddit, Product Hunt, dev.to and
the MCP directory cards — is in [LAUNCH.md](LAUNCH.md). This file is the strategy;
that one is the text.

## The asset to lead with

`https://motionlens.dev/animations/linear-app-hero-animation` — a decoded hero with
choreography, storyboard and code. It proves the product in one scroll, needs no
signup, and is the link every post should use.

Keep the list current: an analysis of something the audience already knows
(Linear, Framer, Vercel, Raycast) outperforms anything abstract.

## Channels, in order of return

| Channel | What to post | Notes |
| --- | --- | --- |
| **MCP directories** | Server card at `/api/mcp` | [Smithery](https://smithery.ai), [mcp.so](https://mcp.so), [PulseMCP](https://pulsemcp.com), [Glama](https://glama.ai/mcp/servers). These show install counts publicly — the only usage number a stranger can verify. |
| **Show HN** | "Show HN: MotionLens – turn UI animations into specs AI agents can build from" | Link the gallery, not the signup. Reply to every comment within the hour. |
| **X / Bluesky** | 30s screen recording of clip → blueprint → code | Native video, no link in the first post. Post the same clip as a reply. |
| **r/nextjs, r/reactjs, r/ClaudeAI** | "I built a tool that reads an animation and writes the Framer Motion code" | One sub per week, written as a builder not an advertiser. |
| **Product Hunt** | Gallery-led launch, first comment explains the MCP angle | Schedule for 00:01 PT; have 5 people ready to comment, not upvote. |
| **dev.to / Hashnode** | "Why AI agents can't read motion (and what to feed them instead)" | Technical, links the API reference, crosspost to the blog. |
| **awesome-* lists** | PR into `awesome-mcp-servers`, `awesome-ai-devtools` | Genuinely useful, permanently discoverable, one line. |

## The launch post that works

Structure that has held up for dev tools:

1. One sentence of problem, in the user's words: *"You can't paste a video into Claude Code."*
2. The artifact — a GIF or video of clip → blueprint, 15 seconds, captioned.
3. What it costs you to try: *"5 credits, no card."*
4. One honest limitation: *"It can't tell you the spring stiffness; it gives you the curve and the frame timing."*
5. The link.

Avoid: "excited to announce", feature lists longer than three items, screenshots of
dashboards nobody has context for.

## What to measure

| Signal | Where | Why it matters |
| --- | --- | --- |
| Signup → first analysis | Supabase / GA4 | Anything below 50% means the first run is too slow or unclear |
| Analyses per user in week 1 | Supabase | The only retention number that matters early |
| MCP keys created | `/settings` | Your agent-users are the ones who renew |
| Directory installs | Smithery / mcp.so | Public, third-party verifiable |

Publish the numbers you are willing to stand behind. A screenshot of real usage
beats any badge.
