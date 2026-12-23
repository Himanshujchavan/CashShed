# Architecture draft

## Report calculation flow

```mermaid
flowchart TD
  A[Workload input] --> B[Zod validation]
  B --> C[Pure calculateReport]
  C --> D[Stage 0 baseline]
  D --> E[Stage 1 downgrade or routing]
  E --> F[Stage 2 caching per stream]
  F --> G[Stage 3 batch on deferrable share]
  G --> H[Stage 4 20 percent Meterline]
  H --> I[Rounded line snapshots]
  I --> J[Report aggregate and status]
```

The cost engine has no I/O. Its price book and tier inputs are immutable data
or test fixtures. Server routes recompute submissions rather than trusting
client totals. The only AI call remains the plain-English intake endpoint.
When cache and batch do not stack for a stream, the engine applies the larger
of the two independent savings estimates and credits only that lever.

## Request flow (Day 3)

```mermaid
flowchart LR
  F[Workload form] -->|Zod parse| C[POST /api/report]
  C -->|size cap + Zod + priced-model check| E[buildReport]
  E --> R[ReportResult JSON]
  R -->|schema re-validated in browser| V[ReportView]
```

- The browser sends only workload inputs. The route validates them, rejects
  models that are not in the verified price book, and recomputes everything
  with `buildReport`, so totals can never come from the client.
- The model change is chosen by cost after caching and batch, so the
  recommendation always matches the cheapest row in the options table.
- Each top-3 option is priced as the sole destination for the line. It is not
  re-routed or re-downgraded.
- `/api/report` makes no LLM call, so it cannot spend LLM budget. It is still
  rate limited per IP (60 per 10 minutes) and fails open if Redis is down.

## Plain-English intake (Day 4)

```mermaid
flowchart TD
  T[Text box, max 1,000 chars] --> A[POST /api/intake]
  A --> G1{Enabled and priced?}
  G1 -->|no| M[Manual form message]
  G1 --> G2[Size and Zod checks]
  G2 --> G3[Per-IP burst and daily limits]
  G3 --> G4[Atomic reserve of worst-case cost]
  G4 -->|cap reached| M
  G4 --> L[One LLM call: temp 0, 1,200 token cap, 10 s, no retry]
  L --> V[Zod validate output]
  V -->|invalid| M
  V --> C[Convert: alias models, clamp, mark inferred]
  C --> R[Editable fieldsets with Inferred badges]
  R -->|person presses Calculate| E[POST /api/report, deterministic engine]
```

- The model only reads facts from the text. Model names, bounds, rounding and
  every number the engine sees are resolved in plain code, and the person
  reviews them first. No cost is calculated until they press Calculate.
- Every refusal returns `{fallback: "manual", code, reason}` and leaves the
  manual form fully usable. AI off, cap hit, rate limit, timeout and bad output
  all end in the same place.

### How LLM cost and latency stay bounded

| Control | Value | Effect |
| --- | --- | --- |
| Input length | 1,000 characters, 8 KB body | Caps prompt size. |
| Output length | 1,200 tokens, temperature 0 | Caps reply size and variance. |
| Calls per request | 1, no retries | A retry would spend again. |
| Timeout | 10 s server, 15 s browser | Bounds latency. |
| Per-IP limits | 6 per 10 minutes, 20 per day | Stops one visitor draining the cap. |
| Daily spend cap | `DAILY_LLM_BUDGET_USD`, clamped to $3.00 | Hard ceiling, below the brief's $5/day. |
| Provider-side limit | Set a hard limit on the key's dashboard | Second line of defence. |

The cap is enforced by **reserving the worst-case cost before the call**
(prompt bytes plus 1,200 output tokens at the model's price) in one atomic
Redis script, then settling to actual usage afterwards. Because the check and
the add happen together, concurrent requests cannot overshoot the cap.

**What happens when the cap is hit:** the request is refused with
`budget_exhausted` before any LLM call, the visitor sees "AI intake has reached
its daily limit. Enter your workload below.", and everything else keeps
working. The counter is keyed by UTC date, so a fresh budget opens at 00:00 UTC.

**If Redis is down:** intake fails closed (no LLM call, same manual-form
message). An unguarded call is the one outcome that must not happen. Reports
fail open instead, because they cost nothing.

**Known limits:** per-IP limiting trusts the first `x-forwarded-for` entry,
which Vercel sets itself. Behind a proxy that appends, a caller could vary it,
so the daily cap, not the IP limit, is the real cost control. Intake is off
until `INTAKE_INPUT_PER_1M` and `INTAKE_OUTPUT_PER_1M` are set, since the
worst-case cost cannot be computed without them.

## Stack rationale

Next.js serves the UI, API routes and Open Graph images from one TypeScript codebase. The alternative, a Vite single-page app plus a separate API, would need a second deployment and extra work for per-report social previews.

## Worst-case intake cost

Before each model call, the app reserves `input bytes × input price + 1,200 output tokens × output price` (prices per 1M tokens). Bytes are a generous upper bound on tokens. The daily total is capped by `DAILY_LLM_BUDGET_USD` (clamped to $3.00), so a day's estimated spend stays within the cap however many requests arrive. This relies on the configured prices being correct, so also set a provider-side limit.

## Plan for 10,000 reports a day (not load-tested)

That averages about 0.12 reports per second; plan for peaks around 20 times higher.

- **Database:** use Neon's pooled or HTTP connection, keep one insert per report, and read by the indexed slug.
- **Redis:** count commands per request and choose an Upstash plan with headroom above the peak.
- **OG images:** reports don't change, so cache images at the CDN by slug.
- **Email:** queue sends and retry with backoff; check the Resend plan's daily and per-second limits.
- **LLM spend:** bounded by the daily cap, so it does not grow with report volume. Above the cap, users get the manual form.
