# CashShed by Meterline: LLM Cost Optimizer

CashShed is a free, no-login web app that shows engineers and founders what their LLM API bill should cost. You describe a workload in plain English or fill in a form, and it returns a deterministic breakdown of savings from cheaper models, prompt caching, batch pricing and routing, plus a shareable public report link with a social card. It is built for developers, founding engineers and technical founders whose API spend keeps growing, and it doubles as a lead-generation tool for Meterline, a fictional company that sells committed-use LLM capacity at a flat 20% discount.

## Live app

**Deployed URL:** [ADD DEPLOYED URL, for example https://cashshed.vercel.app](ADD_DEPLOYED_URL)

## Demo video

[Watch the demo video](ADD_VIDEO_URL): [ADD ONE LINE: what the video shows, about 2 minutes]

## Screenshots

<!-- Capture these from the DEPLOYED app, save them in docs/screenshots/, and keep the file names below. -->

| Workload input and plain-English intake | Results: headline numbers and lever chart |
|---|---|
| ![Workload form with plain-English intake](docs/screenshots/01-workload-form.png) | ![Results page with headline savings and lever chart](docs/screenshots/02-results-levers.png) |

| Per-line breakdown with top-3 model options | Shared public report and its social card |
|---|---|
| ![Per-line cost breakdown and model options](docs/screenshots/03-line-breakdown.png) | ![Public report page and Open Graph share card](docs/screenshots/04-shared-report.png) |

## Quick start

**Prerequisites:** Node.js 24 (the version CI uses), npm, and a Postgres database such as a free Neon project. Calculating a report saves it, so a database is needed even for local development.

### Install and run locally

```bash
git clone <your-repo-url> && cd CashShed
npm ci
cp .env.example .env.local        # then edit it, see Environment variables
DATABASE_URL="<your postgres url>" npm run db:migrate
npm run dev                       # http://localhost:3000
```

- `drizzle-kit` does not read `.env.local`, so pass `DATABASE_URL` inline when migrating.
- To run without any LLM spend, set `AI_INTAKE_ENABLED=false`. The manual form works fully, and a placeholder `INTAKE_API_KEY` is enough.
- Outside production, rate limits use an in-memory store, so Upstash is not needed locally, and `EMAIL_MODE=dev_noop` sends no real email.

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | yes | Public site URL, used for report links and share cards. The only `NEXT_PUBLIC_` variable. |
| `DATABASE_URL` | yes | Postgres connection string |
| `AI_INTAKE_ENABLED` | yes | `false` turns AI intake off and leaves the manual form working |
| `INTAKE_BASE_URL` | for intake | Any OpenAI-compatible chat-completions endpoint (HTTPS required in production) |
| `INTAKE_MODEL`, `INTAKE_API_KEY` | for intake | Model ID and a **dedicated** key. Also set a hard spend limit of $5 or less in the provider dashboard. |
| `INTAKE_INPUT_PER_1M`, `INTAKE_OUTPUT_PER_1M` | for intake | USD per 1M tokens from the provider's official price page. Intake stays disabled until both are set, because the spend cap needs them. |
| `INTAKE_RESPONSE_FORMAT` | no | `json_schema` (default) or `json_object` |
| `DAILY_LLM_BUDGET_USD` | no | Daily LLM spend cap. Default 1.50, clamped to at most 3.00. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | production | Shared rate limits and the daily spend counter |
| `EMAIL_MODE` | no | `dev_noop` (default, sends nothing), `test`, or `verified`. Production validation rejects `dev_noop`. |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | for email | Required when `EMAIL_MODE` is not `dev_noop` |
| `RESEND_TEST_RECIPIENT` | `test` mode | In `test` mode every report email goes to this one address |
| `SKIP_ENV_VALIDATION` | no | Set to `1` only for build-time tooling |
| `CRON_SECRET` | no | Reserved for the unbuilt price-alert bonus |

Server variables are validated with Zod in `src/lib/env.server.ts`, which imports `server-only`. `src/lib/env.client.ts` exposes only the site URL, and an ESLint rule forbids any `"use client"` file from importing the server module.

### Email modes
- `dev_noop`: nothing is sent. Use for local development.
- `test`: Resend sends only to `RESEND_TEST_RECIPIENT`. This is the fallback while a sender domain is not yet verified.
- `verified`: emails go to the visitor. This needs a Resend sender domain that has been verified.

### Deploy

1. Import the repository into Vercel (or another Next.js host).
2. Set the environment variables above. Production needs `NEXT_PUBLIC_SITE_URL`, `DATABASE_URL`, both Upstash variables, an email mode other than `dev_noop`, and the intake variables if you want AI intake.
3. Apply migrations to the production database: `DATABASE_URL="<production url>" npm run db:migrate`.
4. Deploy, then run through the checks in [Before launch](#before-launch).

## Decisions

1. **Downgrades are ranked by cost after caching and batch, not by list price.** A model that looks cheaper per token can cost more for a workload that benefits from the current model's caching.
2. **Seven task types instead of the brief's six.** RAG/Q&A is its own type because retrieval-grounded workloads have a different prompt and cache profile from ordinary chat. Classification and extraction are listed separately, which is more granular than the brief's combined "classification/extraction" type.
3. **DeepSeek has no mid-tier entry.** Its official pricing page lists only two priced families, and a third was not invented.
4. **Plain CSS bars instead of a chart library.** The waterfall needs only a few bars, and this keeps client JavaScript small for the mobile Lighthouse targets.
5. **Email defaults to a no-op, with a test mode.** Development cannot mail real people by accident, and a missing sender domain never blocks saving a report.

More are logged in `docs/decisions.md`.

## What is implemented

All six MVP features from the brief are built.

### 1. Workload input
- Add, edit, duplicate and remove up to 10 workload lines, with starter presets (for example "Support bot + ticket tagging").
- Per line: provider and model, requests per month, average input and output tokens, task type, quality requirement (`must stay frontier`, `good enough`, `cheapest that works`), share of input that is a repeated prefix (for caching), and share of requests that can wait 24 hours (for batch).
- The draft is saved in `localStorage` and restored after a reload, with a hydration-safe load.
- Numbers are validated with Zod and shown as field-level errors.

### 2. Plain-English intake (the only LLM feature)
- A text box turns a description such as "40k support chats a month plus a nightly job that tags 200k tickets" into structured workload lines.
- The model returns JSON that is validated against a Zod schema. Model names are mapped to the catalog, numbers are clamped or rejected, and unknown models become empty with a warning.
- The extracted lines are shown for review and editing **before** any cost is calculated. Values the model guessed are marked "Inferred".
- If the call fails, times out, returns invalid data, hits a rate limit or the daily budget, or `AI_INTAKE_ENABLED=false`, the user sees a clear message and the manual form keeps working.
- The raw description text is not stored. See `PROMPTS.md` for the prompt and schema, and `evals/intake-cases.json` for the test inputs.

### 3. Cost engine (deterministic, no LLM)
`src/lib/cost-engine/` is a set of pure TypeScript functions. For every line it applies these steps in order:

| Step | What happens |
|---|---|
| 0. Baseline | Input and output tokens at the current model's list price |
| 1. Model change | **Downgrade** to the cheapest eligible model, **or** **route** an assumed easy share of requests to a small model, never both on one line. `must stay frontier` lines are never moved below frontier. |
| 2. Prompt caching | Priced on the model actually recommended, using its cache write and read prices, TTL and minimum prefix |
| 3. Batch pricing | Applied to the share that can wait up to 24 hours, using the recommended model's batch discount and stacking rule |
| 4. Meterline committed capacity | A flat 20% off the spend that remains, shown separately from self-serve savings |

- Money is rounded to whole cents after each stage, and every lever is `previous - current`, so the levers add up exactly to `baseline - final`.
- Setups that save less than $50 a month are reported as **already efficient**. The tool does not invent savings.
- Top-3 model options per line, each with price, quality tier and a trade-off note, come from deterministic templates.
- The assumed easy-request split per task type, the 20% discount and the lever order are all shown on the results page under "How we calculated this".

### 4. Results page
- Headline numbers: current monthly spend, optimised monthly spend, annual savings.
- A lever chart (plain HTML and CSS bars, no chart library) that separates each lever and Meterline's discount.
- Per-line cards: current model and cost, recommended change, savings, and a one-sentence reason.
- A top-3 model comparison for each line and an assumptions panel.
- Three next-step states: over $1,000 a month surfaces Meterline prominently, under $50 gives an honest "already lean" message with a price-drop alert signup, and the range in between shows a balanced save-report prompt.

### 5. Lead capture and abuse protection
- After seeing results, a visitor can save the report by entering an email, with optional company, role and monthly spend band. They can also ask for a call or opt in to price-drop alerts.
- Leads are stored in Postgres. Each lead is unique per report and email address.
- A transactional email with the report link is sent through Resend. A send failure never blocks saving the lead.
- Protection on the intake, report and lead endpoints: per-IP rate limits, request size and text length limits, a honeypot field on the lead form, and a hard daily spend cap on the LLM key. See [Cost and abuse safety](#cost-and-abuse-safety).

### 6. Shareable report URL
- Every calculated report is saved as an immutable snapshot and gets an unguessable 16-character link at `/reports/[slug]`.
- The public page is built from the stored snapshot only. Email, company and role live in a separate `leads` table that the public page never reads.
- A dynamic Open Graph image (`next/og`) shows the annual savings figure, with Open Graph and Twitter card metadata.
- Each snapshot records the price-book version and engine version it was calculated with.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Run, build and serve the app |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Run all Vitest tests (13 files, 143 tests) |
| `npm run test:engine` | Only the cost-engine tests |
| `npm run db:generate` / `db:migrate` | Generate and apply Drizzle migrations |
| `npm run docs:generate` | Regenerate `PRICING_SOURCES.md` and `MODEL_TIERS.md` from the data files |
| `npm run check:data` | Data integrity check. `RELEASE_CHECK=1 npm run check:data` is the strict release gate. |
| `npm run eval:intake` | Run the intake eval cases against a real model using the `INTAKE_*` variables. **Spends LLM budget** (a few cents), so run it by hand. It is not part of CI. |

## Cost and abuse safety

The brief requires that a visitor cannot run up more than $5 a day on the LLM key. Several layers apply:

- The LLM is called only from `POST /api/intake`, on the server. No keys reach the client bundle.
- Each call has a capped output size, a hard timeout, and a maximum input length.
- Before every call, the worst-case cost is reserved against a daily budget (default $1.50, clamped to $3.00) in Redis. After the call, the actual usage is reconciled. If the budget is spent or the store is unreachable in production, intake fails closed and the manual form takes over.
- Per-IP limits: intake 6 per 10 minutes and 20 per day, lead submissions 5 per 10 minutes, report creation 60 per 10 minutes. Limited responses return `429` with `Retry-After`.
- The lead form has a honeypot field, and `/api/report` makes no LLM call, so it cannot spend LLM budget.
- Use a dedicated provider key with its own hard limit, as the last line of defence.

`ARCHITECTURE.md` has the worst-case cost arithmetic.

## What is stored

- **Reports:** your workload inputs (including the line names you typed), the calculated result, and the price-book and engine versions. Anyone with the report link can see these.
- **Leads:** email and any optional company, role, spend band and opt-ins, stored separately from reports and never shown on public pages.
- **Plain-English descriptions:** not stored. They are sent to the configured intake model provider to be read.

## Tests and CI

`npm test` runs 143 Vitest tests across 13 files, covering the cost engine (baseline math, downgrade vs routing, caching and batch rules, lever reconciliation, status thresholds), intake output validation and fallback, the intake handler, rate limits and the spend cap, lead handling, the report API and the privacy of public reports, workload-draft persistence, and data checks. See `TESTS.md` for the full list.

GitHub Actions (`.github/workflows/ci.yml`) runs lint, type-check, tests and a production build on every push and pull request to `main`, plus a Gitleaks secret scan.

## Repository map

```text
src/app/                 pages and API routes (/, /reports/[slug], /api/intake, /api/report, /api/leads)
src/components/          workload builder, intake panel, results view
src/lib/cost-engine/     deterministic cost engine
src/lib/intake/          LLM client, prompt, output validation, budget math
src/lib/guards/          rate limiting and spend counter (Upstash, in-memory in dev)
src/lib/report/          report building, storage, public serializer
src/lib/leads/           lead handling and Resend email
src/lib/schemas/         Zod schemas shared by forms, API and LLM output
src/data/                model prices, tier placements, presets, version constants
src/db/schema.ts         Drizzle tables: reports, leads, api_usage_daily
tests/                   unit tests and fixtures
evals/                   intake eval cases
scripts/                 docs generator, data checks, intake eval runner
```

## Known gaps

Be aware of these before relying on the numbers or submitting:

- **Quality tiers are provisional.** `src/data/model-tiers.ts` currently places models by their size class for every task type. That is a stand-in and not task-specific benchmark evidence, and `MODEL_TIERS.md` says so. `RELEASE_CHECK=1 npm run check:data` fails until real, sourced placements replace it.
- **No verified open-weight model yet.** Both Groq entries are still marked `todo`, so the open-weight provider requirement is unmet and the same release check fails on it.
- **Intake has not been run against a live model** in this repository's records. Set the intake prices and a spend-limited key, then run `npm run eval:intake` and record real results in `PROMPTS.md`.
- **No on-page notice that report links are public.** The data is separated correctly, but the interface does not yet tell visitors that anyone with the link can see their models, volumes and savings. Add this before launch.
- **The intake eval script has no confirmation guard.** It spends real LLM budget as soon as it runs.
- **Prices change.** Every price carries a source URL and the date it was checked. Re-check them in your submission week.
- **Bonus features are not built:** the live spot-check, usage CSV import, price-change alerts (the opt-in is stored, but nothing sends alerts), the embeddable widget and the launch post.
- **Load behaviour is untested.** The 10,000 reports a day plan in `ARCHITECTURE.md` is a design, not a measurement.

## Before launch

- [ ] Apply migrations to the production database
- [ ] Confirm a report saves and its public link opens in a private window
- [ ] Confirm the public page and the share-card URL contain no email, company or role
- [ ] Run Lighthouse on mobile for `/` and a report page (targets: Performance 85, Accessibility 90, Best Practices 90)
- [ ] Set `DAILY_LLM_BUDGET_USD=0.01` in a preview and confirm the manual-form fallback appears
- [ ] Confirm email in `test` or `verified` mode, and check spam folders
- [ ] Add the live URL, screenshots and demo video at the top of this file

## Documentation

| File | Contents |
|---|---|
| `ARCHITECTURE.md` | System diagram, data flow, stack rationale, cost and latency bounds, scaling plan |
| `PRICING_SOURCES.md` | Every price with its official URL and check date (generated) |
| `MODEL_TIERS.md` | Quality tiers per task type (generated) |
| `PROMPTS.md` | Intake prompt, output schema, and failed attempts |
| `TESTS.md` | Every automated test and how to run it |
| `LANDING_COPY.md` | Hero copy, call to action, and FAQ |
| `METRICS.md` | North Star and input metrics |
| `BUILD_LOG.md` | Daily build log |
| `docs/decisions.md` | Running log of design decisions |