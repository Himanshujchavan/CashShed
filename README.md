# TokenTrim by Meterline — LLM Cost Optimizer

> **Status:** Day 1 Foundation (skeleton README; screenshots, deployed URL, and final metrics will be added on Day 6).

Free, no-login LLM FinOps calculator built for **Meterline**. Cold visitors can describe an LLM workload in plain English or enter structured volumes, review a deterministic cost breakdown across model right-sizing, prompt caching, batch deferral, and Meterline committed-use savings, save a report by email, and share a public URL with a dynamic Open Graph savings card.

## Stack

- **Framework:** Next.js App Router + TypeScript (`strict` + `noUncheckedIndexedAccess`)
- **Styling & UI:** Tailwind CSS v4 + shadcn/ui (Radix) + Lucide icons
- **Validation:** Zod (single source of truth for env, forms, API bodies, and intake schema)
- **Database & Limits:** Neon Postgres + Drizzle ORM, Upstash Redis rate limiting (Day 1B / Day 4)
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
- **Day 2:** Deterministic cost engine + unit tests + generated pricing/tier docs
- **Day 3:** Workload builder UI, presets, and presentational `ReportView`
- **Day 4:** Plain-English intake (`POST /api/intake`), budget cap, rate limiter, evals
- **Day 5:** Report persistence (`/r/[slug]`), OG image, lead capture + Resend, docs
- **Day 6:** End-to-end verification, failure drills, Lighthouse/a11y audit, release
