# Contributing

Thanks for looking. This repo is the production codebase behind
[motionlens.dev](https://motionlens.dev), so the bar is "would we ship this",
not "does it compile".

## Before you open a PR

```bash
npm install
npm run typecheck   # tsc --noEmit, strict — this is what CI runs on your PR
```

`npm run build` needs live service credentials (Supabase, R2, Dodo), so you
don't have to run it; the maintainer's deploy preview builds every PR. If you
touch `mcp/`, also run `cd mcp && npm ci && npm run build`.

### Your first PR, step by step

1. Fork the repo, then `git checkout -b fix/short-description`.
2. Make one focused change; add a line under **Unreleased** in `CHANGELOG.md`.
3. `npm run typecheck`, commit, push, open the PR and link the issue (`Closes #N`).
4. Expect a first review within 48 hours. Small, scoped PRs merge fastest.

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
