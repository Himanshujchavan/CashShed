# Dev Log: CashShed

## Day 1 — 2026-12-18
**Hours worked:** 4hr
**Shipped today:** Next.js foundation with separate client and server env validation, security headers, CI workflow and first env tests (`1cc78ec`). Chose a working product name (TokenTrim), a single webfont and clickjacking protection.
**Learned:** The security policy needs `'unsafe-eval'` in development, so I limited it to non-production and kept production strict.
**Stuck on:** The product name. TokenTrim is provisional until domain, GitHub handle and trademark availability are checked.
**Tomorrow:** Set up the database and schemas, build the workload form and start the cost engine.

## Day 2 — 2026-12-19
**Hours worked:** 6hr
**Shipped today:** Drizzle schema and Zod schemas (`bf5b627`), persisted manual workload builder (`2ca6fd8`), pricing research checklist (`aced452`), deterministic cost engine with fixtures (`3b144f5`), pricing and routing fixes (`7898b59`, `ab1cf36`). Several commits were co-authored by GitHub Copilot's agent.
**Learned:** Where cache and batch discounts do not stack, applying whichever saves more avoids double counting without dropping a valid saving. Rounding to whole cents at each stage keeps lever totals exact.
**Stuck on:** No public per-token price found for Llama on Groq, and only two priced DeepSeek model families. Left both as explicit gaps and did not invent numbers.
**Tomorrow:** Build the results page and check the engine against the real price catalog.

## Day 3 — 2026-12-20
**Hours worked:** 5hr
**Shipped today:** Results page (headline numbers, lever chart, per-line breakdown, top-3 options, assumptions), report API, starter presets, and the builder split into smaller modules (`f86580e`, `bb46e41`, `9a65b30`).
**Learned:** Running the real price catalog end to end caught a bug the fixture tests missed. Downgrades must be ranked by cost after levers, not by list price.
**Stuck on:** All top-3 options showed the same cost because each candidate was downgraded again; fixed by pricing each on its own, with regression tests. A commit also moved the project into a nested `CashShed-main/` folder.
**Tomorrow:** Add plain-English intake with a review step, and protect the LLM spend.

## Day 4 — 2026-12-21
**Hours worked:** 7hr
**Shipped today:** Plain-English intake prompt and review/edit flow, inferred-value badges, rate limits and the daily LLM spend cap. No commit is dated today; this work was committed on 22 December (`e5cafa3`).
**Learned:** Driving the UI found two bugs unit tests missed: focus could not reach a disabled model dropdown, and editing input tokens cleared an unrelated "Inferred" badge.
**Stuck on:** No live LLM key, so the prompt was only run against a mocked provider.
**Tomorrow:** Commit the intake work, then build lead capture and shareable reports.

## Day 5 — 2026-12-22
**Hours worked:** 4hr
**Shipped today:** Committed the intake work, evals and tests (`e5cafa3`). Added lead capture, report email, public report page and Open Graph image (`0d2a6d9`).
**Learned:** The public report should be built only from the stored snapshot, with email and company kept in a separate table. A failed email must not block saving the lead.
**Stuck on:** The intake prompt still had no recorded run against a live model.
**Tomorrow:** Write the business documents and README, and back the model tiers with evidence.

## Day 6 — 2026-12-23
**Hours worked:** 5hr
**Shipped today:** GTM, unit economics, landing copy, metrics, a rewritten README, tier-evidence data, model data updates and coverage tests (`bda98d9`).
**Learned:** Tier placements need a source for each model. A model with no score for a task should not be recommended for it.
**Stuck on:** The general benchmark index is only a proxy for individual tasks, so most placements remain judgment calls. The Groq entries are still unverified.
**Tomorrow:** Make the product name consistent, check the model call and finish the production build.

## Day 7 — 2026-12-24
**Hours worked:** 5hr
**Shipped today:** Renamed TokenTrim to CashShed in the UI, adjusted the model call for GPT-6 Luna, added `neon.ts` (`30b05c6`), and reworded the Meterline prompt to say the totals already include the discount (`da2590c`).
**Learned:** GPT-6 Luna accepts `temperature` only with reasoning switched off. The Meterline message has to say clearly that the totals already include the 20% discount.
**Stuck on:** The page title template still uses the old name, and the README still lacks the deployed URL, demo video and screenshots.
**Tomorrow:** Fix the remaining name and README gaps and complete the submission files.