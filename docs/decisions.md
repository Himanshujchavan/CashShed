# Architecture & Product Decisions

One-line log of ambiguous decisions (`YYYY-MM-DD | Decision | Reason`).

- 2026-12-18 | Provisional product name set to **TokenTrim** (by Meterline) | Punchy, self-explanatory Product Hunt name aligned with LLM token spend reduction; user to verify domain, GitHub handle, and trademark availability.
- 2026-12-18 | Single webfont `Inter` (weights 400, 500, 600) with system monospace fallback | Keeps LCP/CLS lean under the 1-font-family, <=3-weight performance rule.
- 2026-12-18 | Security headers set via `next.config.ts` with `frame-ancestors 'none'` and `X-Frame-Options: DENY` | Blocks clickjacking by default while keeping static landing pages cacheable; `'unsafe-eval'` in CSP is restricted to non-production dev mode.
- 2026-12-19 | Standardized the 6 `TaskType` values as `classification`, `extraction`, `summarization`, `chat`, `coding`, `agentic` | Covers all task types referenced in the routing/tier spec (`classification`, `extraction`, `chat`, `agentic`) plus the two primary enterprise LLM workloads (`summarization`, `coding`).
- 2026-12-19 | Synthetic average prices may appear only in test/dev fixtures and never in the production catalog | User approved a dummy average for development; unverified commercial pricing remains excluded until a primary source is recorded.
- 2026-12-19 | The engine uses whole-cent stage rounding and lever subtraction | This makes baseline-minus-final decompositions exact and prevents independent rounding drift across line and report totals.
