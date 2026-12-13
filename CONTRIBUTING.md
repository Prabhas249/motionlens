# Contributing

Thanks for looking. This repo is the production codebase behind
[motionlens.dev](https://motionlens.dev), so the bar is "would we ship this",
not "does it compile".

## Before you open a PR

```bash
npm install
npm run typecheck   # tsc --noEmit, strict
npm run build       # the real gate: RSC boundaries, fonts, tracing
```

- Keep changes scoped. One concern per PR.
- Match the surrounding code: RSC by default, `"use client"` only where state or
  browser APIs are needed; comments explain *why*, not *what*.
- UI work follows two rules: animate `transform` and `opacity` only, and use the
  easing tokens in `styles/motion.css` instead of ad-hoc curves.
- New outbound URLs go through `assertPublicUrl` / `fetchPublic`. Never call
  `fetch` on a user-supplied URL directly.

## Bug reports

Include what you expected, what happened, and the smallest clip or URL that
reproduces it. Security issues go to **support@motionlens.dev** instead — see
[SECURITY.md](SECURITY.md).
