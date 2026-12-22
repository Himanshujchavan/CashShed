# TokenTrim by Meterline — LLM Cost Optimizer

> **Status:** Day 3 — workload builder, server-side report API, and results page are working. Plain-English intake, public reports, and lead capture are not built yet. Screenshots and the deployed URL will be added on Day 6.

Free, no-login LLM FinOps calculator built for **Meterline**. Cold visitors can describe an LLM workload in plain English or enter structured volumes, review a deterministic cost breakdown across model right-sizing, prompt caching, batch deferral, and Meterline committed-use savings, save a report by email, and share a public URL with a dynamic Open Graph savings card.

## Stack

- **Framework:** Next.js App Router + TypeScript (`strict` + `noUncheckedIndexedAccess`)
- **Styling & UI:** Tailwind CSS v4 + shadcn/ui (Radix) + Lucide icons
- **Validation:** Zod (single source of truth for env, forms, API bodies, and intake schema)
- **Database & Limits:** Neon Postgres + Drizzle ORM, Upstash Redis rate limiting and LLM spend cap (Day 4)
- **Email:** Resend (Day 5)
- **Testing & CI:** Vitest, ESLint, TypeScript check, Next.js build, and Gitleaks

## Environment & Security

- `src/lib/env.server.ts` starts with `import "server-only"` and Zod-validates all server environment variables (clamping `DAILY_LLM_BUDGET_USD` to at most `$3.00`).
- `src/lib/env.client.ts` exposes only `NEXT_PUBLIC_SITE_URL`.
- ESLint enforces that no `"use client"` file can import `env.server`.
- Copy `.env.example` to `.env.local` for local development.

## Local Commands

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

## Build Schedule

- **Day 1:** Foundation, schemas & Drizzle/Neon setup, pricing research
- **Day 2:** Deterministic cost engine, fixture tests, generated pricing/tier docs
- **Day 3:** Workload builder, presets, results presentation, and Lighthouse check
- **Day 4:** Plain-English intake, budget/rate limits, fallback UI, and mocked evals
- **Day 5:** Public reports, OG image, lead capture/email, docs, and MVP gate
- **Day 6:** Test and release only; no feature work

## LLM intake settings

Intake is optional and **off by default** until its prices are set. Copy
`.env.example` to `.env.local` and fill in:

| Variable | Purpose |
| --- | --- |
| `AI_INTAKE_ENABLED` | Master switch. `false` leaves the manual flow fully working. |
| `INTAKE_BASE_URL` | Any OpenAI-compatible chat-completions endpoint. https required in production. |
| `INTAKE_MODEL`, `INTAKE_API_KEY` | Model ID and a dedicated key. Also set a hard limit in the provider dashboard. |
| `INTAKE_INPUT_PER_1M`, `INTAKE_OUTPUT_PER_1M` | USD per 1M tokens from the provider's official page. Needed to enforce the cap. |
| `INTAKE_RESPONSE_FORMAT` | `json_schema` (default) or `json_object`. |
| `DAILY_LLM_BUDGET_USD` | Daily cap, clamped to 3.00. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Required in production for rate limits and the spend counter. |

Try the prompt against a real model with `npm run eval:intake`.
