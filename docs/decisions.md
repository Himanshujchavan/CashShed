# Architecture & Product Decisions

One-line log of ambiguous decisions (`YYYY-MM-DD | Decision | Reason`).

- 2026-12-18 | Provisional product name set to **TokenTrim** (by Meterline) | Punchy, self-explanatory Product Hunt name aligned with LLM token spend reduction; user to verify domain, GitHub handle, and trademark availability.
- 2026-12-18 | Single webfont `Inter` (weights 400, 500, 600) with system monospace fallback | Keeps LCP/CLS lean under the 1-font-family, <=3-weight performance rule.
- 2026-12-18 | Security headers set via `next.config.ts` with `frame-ancestors 'none'` and `X-Frame-Options: DENY` | Blocks clickjacking by default while keeping static landing pages cacheable; `'unsafe-eval'` in CSP is restricted to non-production dev mode.
- 2026-12-19 | Standardized the 7 `TaskType` values as `classification`, `extraction`, `summarization`, `rag`, `chat`, `coding`, `agentic` | Keeps RAG distinct because retrieval-grounded workloads have different prompt and cache behavior from ordinary chat.
- 2026-12-19 | Synthetic average prices may appear only in test/dev fixtures and never in the production catalog | User approved a dummy average for development; unverified commercial pricing remains excluded until a primary source is recorded.
- 2026-12-19 | The engine uses whole-cent stage rounding and lever subtraction | This makes baseline-minus-final decompositions exact and prevents independent rounding drift across line and report totals.
- 2026-12-19 | Keep the product name TokenTrim and treat CashShed as the repository name only | Existing product UI and domain copy use TokenTrim; one customer-facing name avoids inconsistent branding.
- 2026-12-19 | Route only models with source-verified prices into the workload selector | Manual calculations must not imply a price for models whose provider lists no public rate.
- 2026-12-19 | Unpriced Groq Llama offerings and missing DeepSeek tier remain explicit catalog gaps | Official sources found contact-sales pricing for Groq Llama and only two priced DeepSeek model families; adding invented IDs or prices would violate data integrity.
- 2026-12-19 | Add `rag` as a distinct task type and report routing savings separately from downgrades | Retrieval-augmented workloads have a distinct profile, and separately named routing savings make model changes transparent.
- 2026-12-19 | For non-stacking cache and batch, apply whichever independent lever saves more per stream | Applying both would double count, while dropping batch categorically can miss a larger valid saving.
- 2026-12-19 | Treat Mistral Large 4 as a reasoning model for the hidden-reasoning cost warning | Mistral describes the model as a hybrid instruct/reasoning model; confirm provider billing treatment before estimating hidden reasoning-token volume.
- 2026-12-19 | Mark every task-tier placement as a judgment call until task-specific benchmark evidence is added | Provider model-class documentation supports provisional groupings but does not establish per-task quality.
- 2026-12-21 | The intake model returns the model name as typed; code maps it to a priced catalog ID | A model cannot invent an ID or price, and every alias match is shown as inferred for the person to confirm.
- 2026-12-21 | Reserve worst-case LLM cost before the call, then settle to actual usage | Check-and-add in one atomic Redis script means concurrent requests cannot overshoot the daily cap.
- 2026-12-21 | Intake fails closed when Redis is unavailable; reports fail open | An unguarded LLM call is the one unacceptable outcome, while the deterministic report costs nothing.
- 2026-12-21 | Intake stays off until the intake model's per-token prices are configured | Without them the worst-case call cost, and so the spend cap, cannot be computed. The price must come from the provider's official page.
- 2026-12-21 | Plain `fetch` for the LLM and Upstash instead of SDKs | No new dependencies, a smaller bundle, and both are fully testable with a stub fetch. The client speaks the OpenAI-compatible chat-completions format.
- 2026-12-21 | A single retry-free LLM call per request | A retry would double worst-case spend; the manual form is the fallback.
- 2026-12-21 | Intake appends lines instead of replacing the form | Typing a description must never destroy workloads the person already entered.
