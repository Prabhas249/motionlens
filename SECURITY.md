# Security

MotionLens runs in two places that both touch untrusted input: the API routes
that accept uploads and URLs, and the headless browser that records live sites.
The rules below are enforced in code, not by convention.

## Report a vulnerability

Email **support@motionlens.dev** with the steps to reproduce. Please don't open a
public issue for anything that could be exploited — you'll get an answer within
72 hours, and credit in the changelog if you want it.

## Threat model

| Surface | Rule | Where |
| --- | --- | --- |
| `POST /api/mcp` (`analyze_clip`, `analyze_url`) | Outbound fetches resolve the host and refuse anything that is not a public address. Every redirect hop is re-checked; the response body is capped instead of buffered. | `lib/safe-url.ts` |
| Runs without an account | Daily caps per address (6 AI runs, 12 films) and a site-wide cap on AI runs (`GUEST_RUNS_PER_DAY`, default 400), counted in the database so a new server instance can't reset them. Addresses are stored only as a hash. | `lib/rate-limit.ts`, `supabase/migrations/0012_rate_hits.sql` |
| Live-site recording | Chromium request interception blocks every non-public origin, including subresources the page loads itself. | `lib/record-url.ts` |
| Clip keys from clients | Keys must belong to the caller *and* contain no `.`/`..`/empty segments before any R2 read or delete. | `lib/r2.ts`, `app/api/analyze/route.ts`, `app/api/mcp/route.ts` (`analyze_clip` `clip_key`) |
| `POST /api/chat`, `/api/generate-code` | Signed-in session required — otherwise the endpoint is an open proxy to the model key. | route handlers |
| `POST /api/corrections` | Signed-in session required; 16KB body cap before anything touches disk. | `app/api/corrections/route.ts` |
| Dodo webhooks | A failed database write returns 5xx so the provider retries; every branch is idempotent. A 200 would silently strand a paying customer on the free plan. | `app/api/webhooks/dodo/route.ts` |
| Account deletion | R2 objects are deleted explicitly — they live outside the Postgres cascade. | `app/api/account/route.ts` |

## Known limits

- Analysis is expensive by design. Credits are checked before the model runs,
  not after.
- Object keys are opaque and always prefixed with the owner's user id; the
  bucket itself is private, and anything served publicly is a signed URL with a
  short lifetime.
