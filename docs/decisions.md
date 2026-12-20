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
