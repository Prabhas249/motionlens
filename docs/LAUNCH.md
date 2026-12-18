# Launch copy

Ready to paste. Every post points at one thing a stranger can do in 20 seconds
with no account: paste a site into motionlens.dev and get its exact animation
timings. Don't lead with signup, pricing or the stack.

The link to use everywhere:

> **https://motionlens.dev**

Every number in this file was measured on production on Dec 18, 2026. Re-check
any number you change before you post it.

## Before you post

- [ ] **Publish npm 1.1.0** (`cd mcp && npm publish`). npm still serves 1.0.1,
      which has no `measure_url` or `compare_urls`, and the posts below promise both.
- [ ] **Bill the production model key.** On the free tier, the blueprint takes 2.5–4
      minutes on production, against about 1 minute locally. The timings table
      doesn't depend on the key: it shows at ~18s either way.
- [ ] **README quick start.** It still leads with "get an API key". After the publish,
      lead with `measure_url`, which needs no key.
- [ ] **Record the clip** for X and the Show HN comment: paste linear.app → timings
      table at ~18s → scroll the rows → Copy timings → paste into Claude Code.
      Real speed, no cuts, 20–30s.
- [ ] Run linear.app, raycast.com and stripe.com from a logged-out browser on a phone.

---

## Show HN

**Title** (HN rules: no superlatives, no "the best")

```
Show HN: MotionLens – read a site's exact animation timings for your coding agent
```

**URL:** `https://motionlens.dev`

**First comment (post it immediately)**

```
Author here. Coding agents are good at layout and bad at motion. "Make the hero
animate in like Linear" gets you a fade with a guessed duration, because the
model has never seen the animation and can't watch a video.

MotionLens opens the page in a headless browser and films it, while hooks in the
page read every animation as it runs: CSS animations and transitions, the Web
Animations API, and libraries that write inline styles every frame, like GSAP.
For each element you get start time, duration, easing, from → to and stagger.
These numbers are read from the running code, not estimated from pixels.

On linear.app it reads 32 animations in about 18 seconds. The headline words,
for example: opacity 0 → 1 and translateY(20%) → none over 1s,
cubic-bezier(.25, .1, .25, 1), 8 words staggered 30ms apart, starting 75ms after
first paint.

Then a vision model watches the film and writes the parts code can't tell you:
the order of beats, what's canvas or WebGL, and a storyboard. It hands all of it
to your agent as a spec, plus Framer Motion, CSS, GSAP or React Native code.

The MCP package (npx -y motionlens-mcp) gets you two tools that need no account
and no API key, and nothing leaves your machine:
- measure_url: those exact timings for any page, including localhost.
- compare_urls: films a reference page and yours, then lists every difference
  in timing, easing and stagger. Your agent can loop on it until they match.

What it can't do:
- Canvas, WebGL and video content are estimated from the film, not read.
- A spring that a script writes frame by frame comes back as the closest
  cubic-bezier, marked ≈.
- From an uploaded screen recording, every timing is an estimate.
- Pages behind a login or a bot wall can't be filmed by the hosted version; the
  local package uses your own Chrome.

It's MIT and the whole engine is in the repo:
https://github.com/Prabhas249/motionlens
Measuring is free without an account. The AI blueprint has free runs per day,
then credits.

Happy to go into how the in-page hooks work, or why reading easing from a page
beats estimating it from video.
```

---

## X / Bluesky thread

**1** *(attach the 20–30s clip; no link in this post)*

```
Coding agents can't watch an animation.

So "animate it like Linear" gets a guess.

MotionLens reads the real timings out of the running page: every duration, delay,
easing and stagger. linear.app: 32 animations in 18 seconds.
```

**2**

```
Linear's headline, read from the page:

opacity 0 → 1
translateY(20%) → none
1s, cubic-bezier(.25, .1, .25, 1)
8 words, 30ms apart, from 75ms

Not estimated from pixels. Read from the code while it ran.
```

**3**

```
It works with CSS animations and transitions, the Web Animations API, and GSAP-style
inline styles.

For what code can't tell you (canvas, WebGL, the order of beats), a vision model
watches the film and says which numbers are estimates.
```

**4**

```
For Claude Code, Cursor or any MCP agent:

npx -y motionlens-mcp

measure_url → exact timings, no key, no account, works on localhost
compare_urls → your page vs the reference, every difference listed

Build it, compare, fix, repeat.
```

**5**

```
Free to try, no account: https://motionlens.dev
MIT, whole engine in the repo: https://github.com/Prabhas249/motionlens
```

---

## Reddit

One subreddit per week. Write as the person who built it, and answer every comment.

### r/webdev or r/Frontend

**Title:** I built a tool that reads a website's exact animation timings (durations, easings, staggers) from the running page

```
I kept trying to copy motion from sites I liked and kept eyeballing it from
DevTools: find the element, find the animation, guess which one fires first.

MotionLens does that for the whole page at once. It opens the page in headless
Chrome, films it, and reads every animation as it runs: CSS animations and
transitions, the Web Animations API, and inline styles a library like GSAP writes
each frame. You get a table: element, property, from → to, start, duration,
easing, stagger.

linear.app comes back with 32 animations in about 18 seconds. raycast.com with 22.
vercel.com has none, which is also an answer: its motion isn't CSS or WAAPI.

Free and no account: https://motionlens.dev
MIT: https://github.com/Prabhas249/motionlens

Limits: canvas/WebGL can't be read, only estimated from the film. JS springs come
back as the closest cubic-bezier, marked ≈.

What would you want it to read that it doesn't?
```

### r/ClaudeAI

**Title:** My agent kept guessing animation timings, so I gave it a tool that measures them

```
Claude Code builds layout fine. Motion it guesses: you point at a hero you like
and get a 300ms ease-out fade.

MotionLens is an MCP server that films a page and reads every animation from the
running code: start, duration, easing, from → to, stagger. Two of its tools need
no API key and run locally:

- measure_url: exact timings for any page, including localhost
- compare_urls: reference page vs yours, lists every difference

So the loop becomes: measure the reference → agent builds it → compare → agent
fixes the diff → compare again.

claude mcp add motionlens -- npx -y motionlens-mcp

Repo (MIT): https://github.com/Prabhas249/motionlens
```

### r/nextjs

**Title:** Measure the exact animation timings of any page (or your localhost) and hand them to your agent

```
Built this for my own Next.js work: point it at a page, get every animation's
duration, delay, easing and stagger read from the running code, then a Framer
Motion version to start from.

Works on localhost through the MCP package, so you can measure the reference,
build yours, and diff the two (compare_urls) before you ship.

Implementation notes, if you're curious:
- Recording is headless Chromium. Hooks installed before the page's own scripts
  see CSS animations, transitions, the Web Animations API and per-frame inline styles.
- The hosted recorder blocks every non-public address, subresources included
  (SECURITY.md).
- On serverless Chromium we had to switch to software compositing: one CPU plus
  SwiftShader gave us one frame per recording.

https://motionlens.dev · https://github.com/Prabhas249/motionlens (MIT)
```

---

## Product Hunt

**Tagline** (60 chars max)

```
Exact animation timings from any page, for your AI agent
```

**Description**

```
Paste a page. MotionLens films it while reading every animation from the running
code: duration, delay, easing, from → to and stagger. Exact numbers, not
estimates. A vision model adds what code can't tell you (beat order, canvas and
WebGL motion, a storyboard), then it writes Framer Motion, CSS, GSAP or React
Native code.

In Claude Code or Cursor, the MCP package measures any page, including localhost,
with no key, and diffs your build against the reference.
```

**First comment**

```
Maker here. I made this because agents kept giving me a generic fade for heroes
I'd pointed at by name. They can't watch video, and a description loses the
numbers.

The turn was to stop estimating from video for anything you can open in a
browser, and read the animation from the page while it runs. On linear.app
that's 32 exact timings in 18 seconds. Video analysis is still there for
recordings and canvas, and marks its numbers as estimates.

Free without an account, and MIT on GitHub.
```

---

## dev.to / Hashnode

**Title:** Stop estimating animation timings from video: read them from the page

Outline: technical, with the product only in the last section.

1. Why agents fail at motion: they can't watch video, and a description loses the
   numbers.
2. Why video is the wrong source when you can open the page: frame rate
   quantizes timing, compression hides small moves, easing has to be fitted to
   noisy samples. On our small video bench (two clips), durations came out about
   40% short.
3. What the page already knows: `document.getAnimations()` covers CSS animations,
   transitions and the Web Animations API. A `MutationObserver` on `style`, sampled
   every frame, catches what libraries write inline.
4. Hooking in before the page's own scripts, wall-clock vs screencast clocks, and
   fitting a cubic-bezier to per-frame values (the ≈ case).
5. What's left for a vision model: canvas, WebGL, beat order.
6. A worked example: linear.app's headline (the numbers in the thread above).
7. The tools: motionlens.dev, `npx -y motionlens-mcp`, the repo.

---

## MCP directories

Use the same card everywhere. Install counts on these pages are the one usage
number a stranger can check without trusting you.

**Name:** MotionLens

**Short description (≤ 80 chars)**

```
Exact animation timings from any page, plus blueprints and code from video.
```

**Long description**

```
MotionLens films a page in headless Chrome and reads every animation from the
running code: start, duration, easing, from → to and stagger, for CSS animations
and transitions, the Web Animations API and GSAP-style inline styles.

Tools:
- measure_url: exact timings for any page, including localhost. No key, no account,
  nothing leaves your machine.
- compare_urls: a reference page vs yours; lists every difference in timing,
  easing, stagger and values. No key.
- analyze_url: the timings plus a vision model's blueprint (beat order, canvas and
  WebGL motion, storyboard) and Framer Motion, CSS, GSAP or React Native code.
- analyze_video: the same blueprint from a screen recording on disk (timings are
  estimates).

Long outputs are written to files so they don't flood the agent's context.
```

**Transport:** stdio package `npx -y motionlens-mcp` (measure_url and compare_urls
need nothing) · hosted HTTP `https://motionlens.dev/api/mcp` with
`Authorization: Bearer <key from /mcp>`

| Directory | Where to submit |
| --- | --- |
| Smithery | https://smithery.ai: "Add server", remote HTTP transport |
| mcp.so | https://mcp.so/submit |
| PulseMCP | https://www.pulsemcp.com/submit |
| Glama | https://glama.ai/mcp/servers: submit the repo |
| awesome-mcp-servers | PR one line into the relevant category |

---

## Launch-day checklist

- [ ] Everything under "Before you post" is done.
- [ ] From a logged-out phone: paste linear.app on motionlens.dev, timings appear,
      Copy timings works.
- [ ] `claude mcp add motionlens -- npx -y motionlens-mcp` works from a clean
      shell, and `measure_url https://linear.app` answers with no env set.
- [ ] `/docs` and `/api-reference` match the tool names in the posts.
- [ ] Reply to every comment for the first two hours. That is the whole launch.
