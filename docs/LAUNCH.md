# Launch copy

Ready to paste. Every post points at the same thing: a finished analysis someone
can read without an account. Do not lead with the signup, the pricing or the
stack.

The link to use everywhere:

> **https://motionlens.dev/animations/linear-app-hero-animation**

Swap it for a fresher analysis once one exists for a site the audience already
knows (Framer, Raycast, Vercel, Linear).

---

## Show HN

**Title**

```
Show HN: MotionLens – turn a UI animation into a spec an AI agent can build from
```

**First comment (post it immediately — HN asks you to)**

```
Author here. The problem I hit: I can describe a layout to Claude Code, but I
can't paste a video into it. "Make the hero animate in like Linear" gets me a
guess, because the model has never seen the thing I'm pointing at.

So I built the missing step. You give it a clip (or a URL); it extracts frames,
reads the motion, and returns a structured blueprint: what triggers the
animation, beat-by-beat choreography, per-element from/to values, durations and
easing, storyboard keyframes with annotations, and an agent-ready prompt. Then it
writes the implementation in Framer Motion, CSS, GSAP or React Native.

No signup needed to see the output — here's a Linear hero decoded end to end:
https://motionlens.dev/animations/linear-app-hero-animation

Two honest limitations. It cannot tell you the spring stiffness or the exact
cubic-bezier of an easing; it gives you the curve shape and the frame timing, and
you get to the real value in a couple of iterations. And it can't recover
anything that isn't visible on screen — hover-only states, scroll-linked
transforms, anything driven by input.

It's a paid product (credits, 5 free on signup) but the engine and API are in the
repo, including a hosted MCP server so an agent can call it directly:
https://github.com/Prabhas249/motionlens

Happy to answer anything about the pipeline — frame extraction, the vision pass,
or why video is a bad format for this.
```

---

## X / Bluesky thread

**1**

```
You can't paste a video into Claude Code.

So "make the hero animate like Linear" gets you a guess.

I built the step in between: clip → blueprint → code. 🎬
```

**2** *(attach a 15–20s screen recording: drop clip → blueprint appears → code appears)*

```
It reads the animation and writes down:

– what triggers it
– the beat-by-beat sequence
– from → to per element
– duration + easing for each
– storyboard frames

Same data, on a page you can read without signing up.
```

**3**

```
Then it writes the implementation: Framer Motion, CSS, GSAP, React Native.

Refine per framework, or drag a wrong annotation to where it belongs and re-run.
```

**4**

```
It also runs as an MCP server, so the agent can call it itself:

claude mcp add --transport http motionlens https://motionlens.dev/api/mcp \
  --header "Authorization: Bearer YOUR_KEY"

analyze_url records a live page, then analyses the recording.
```

**5**

```
What it can't do: spring stiffness, the exact bezier, hover-only states,
scroll-linked motion. You get the curve and the frame timing.

Free to try: https://motionlens.dev
```

---

## Reddit

### r/nextjs

**Title:** I built a tool that turns a UI animation into Framer Motion code (and an MCP server your agent can call)

```
I kept running into the same gap: I can hand Claude Code a design screenshot, but
not a motion reference. "Animate it in like Linear's hero" produces something
plausible that isn't the animation.

So I built the missing representation. Upload a clip or point it at a URL, and it
produces a blueprint — trigger, choreography, per-element from/to, durations and
easing, storyboard frames with annotations — then codegen for Framer Motion, CSS,
GSAP and React Native.

Example output, no account needed:
https://motionlens.dev/animations/linear-app-hero-animation

Some implementation notes people here might care about:
- The recording path is headless Chromium with request interception, so a page
  can't make us fetch a private address as a subresource.
- Every user-supplied URL is resolved and refused unless it's a public IP, and
  redirect hops are re-checked. Write-up: SECURITY.md in the repo.
- Long outputs (blueprint + code) are written to files by the MCP server, because
  they truncate the agent's context otherwise.
- Storyboard frames are WebP; converting them cut ~550KB off the page.

Repo: https://github.com/Prabhas249/motionlens (MIT)

Curious what you'd want it to output that it doesn't.
```

### r/ClaudeAI

**Title:** I gave Claude Code a way to actually see an animation instead of guessing

```
The failure mode: ask an agent to recreate a motion, get something that moves but
isn't the motion, because the reference was a sentence.

MotionLens is an MCP server that takes a clip or a live URL and returns a
structured read of the animation — task list, per-element values, easing,
duration, storyboard — plus generated code for the framework you ask for.

It writes the full blueprint to a file rather than dumping it into context,
which matters more than it sounds: a Precision analysis plus code is easily
15k tokens.

Setup:

claude mcp add --transport http motionlens https://motionlens.dev/api/mcp \
  --header "Authorization: Bearer YOUR_API_KEY"

5 credits on signup, no card. Docs: https://motionlens.dev/docs
```

---

## Product Hunt

**Tagline** (60 chars max)

```
Turn any UI animation into a spec your AI agent can build from
```

**Description**

```
Paste a clip or a URL. MotionLens reads the motion and returns a blueprint: what
triggers it, the beat-by-beat choreography, exact from/to values per element,
durations and easing, storyboard frames with annotations, and an agent-ready
prompt. Then it writes the code — Framer Motion, CSS, GSAP or React Native.

It also runs as an MCP server, so Claude Code and Cursor can call it directly
instead of guessing from a description.
```

**First comment**

```
Maker here. This started as a personal annoyance: I could describe a layout to an
agent perfectly, and still get a generic fade for a hero I'd pointed at by name.

The insight that made it work was refusing to treat video as the output format. A
clip is a bad spec — it's dense, unlabelled and unqueryable. So the pipeline
turns it into the thing an agent can actually use: named elements, ordered beats,
numbers for duration and easing, and a storyboard that shows which frame each
value comes from.

What it doesn't do: invent spring constants, or see states that never appear on
screen. Those need real code or a second recording, and I'd rather say so up
front.

Try a finished analysis without an account:
https://motionlens.dev/animations/linear-app-hero-animation
```

---

## dev.to / Hashnode

**Title:** Why AI agents can't read motion (and what to feed them instead)

Outline — technical, no product pitch until the last third:

1. A video is not a spec. Frame rate, compression and missing labels make it
   unqueryable; an agent can't ask "what's the scale at 240ms".
2. What an agent needs: a named element list, ordered beats, numeric
   duration/easing, and a reference frame per value.
3. How to get there: frame extraction on scene change, motion energy to find the
   interesting window, a vision pass constrained by a JSON schema, and a
   correction loop so a human can fix a bad annotation.
4. Where the approach breaks: springs, hover states, scroll-linked motion,
   anything invisible in one recording.
5. The schema, in full, with a real example. Link the repo.
6. If you want the finished version: link the gallery.

---

## MCP directories

Use the same card everywhere. Install counts on these pages are the one usage
number a stranger can check without trusting you.

**Name:** MotionLens

**Short description (≤ 80 chars)**

```
Read any UI animation into a blueprint, storyboard and agent-ready code.
```

**Long description**

```
MotionLens analyses a screen recording or a live page and returns a structured
Motion Blueprint: the trigger, ordered choreography, per-element from/to values,
durations and easing, storyboard keyframes with annotations, and a prompt an
agent can implement from. It also generates Framer Motion, CSS, GSAP or React
Native code.

Two tools:
- analyze_video — a clip URL you host (mp4/webm/mov, ≤ 30s standard, ≤ 10s
  precision mode).
- analyze_url — MotionLens records the live page in headless Chromium, then
  analyses the recording. Good for hero sections and page transitions.

Long outputs are written to files so they don't flood the agent's context.
```

**Transport:** HTTP (`https://motionlens.dev/api/mcp`) · **stdin package:** `npx -y motionlens-mcp` · **Auth:** `Authorization: Bearer <API key from /settings>`

| Directory | Where to submit |
| --- | --- |
| Smithery | https://smithery.ai — "Add server", remote HTTP transport |
| mcp.so | https://mcp.so/submit |
| PulseMCP | https://www.pulsemcp.com/submit |
| Glama | https://glama.ai/mcp/servers — submit repo |
| awesome-mcp-servers | PR one line into the relevant category |

---

## Launch-day checklist

- [ ] Gallery has at least three analyses of sites the audience recognises.
- [ ] Every gallery page loads without an account, from a logged-out browser.
- [ ] `/docs` and `/api-reference` reflect the current tool names and headers.
- [ ] A fresh signup can run one analysis without hitting a bug (do it yourself,
      incognito, on a phone).
- [ ] `claude mcp add …` works from a clean shell, pasted exactly as written.
- [ ] Pricing page matches what checkout actually charges.
- [ ] Reply to every comment for the first two hours. That is the whole launch.
