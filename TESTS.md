# Test inventory

| File | Coverage | Command |
| --- | --- | --- |
| `tests/unit/env.test.ts` | Server/client environment validation and the dummy build fallback | `npm test -- tests/unit/env.test.ts` |
| `tests/unit/schemas.test.ts` | Workload, intake, lead, and draft Zod contracts | `npm test -- tests/unit/schemas.test.ts` |
| `tests/unit/cost-engine.test.ts` | 27 deterministic engine cases across baseline, separate routing savings, RAG, long-context rates, cache/batch selection, Meterline, exact thresholds, seeded random invariants, independently priced top-3 options, and cache-aware model selection | `npm run test:engine` |
| `tests/unit/model-data.test.ts` | Catalog source/date validation, verified-model filtering, and complete evidence-backed task-tier matrix | `npm test -- tests/unit/model-data.test.ts` |
| `tests/unit/report-api.test.ts` | `POST /api/report`: schema-valid report, server-side recompute ignoring client totals, 400 bad JSON, 422 invalid workload, 422 unpriced model, 413 oversized body, 429 per-IP rate limit, fail-open when the limiter is down | `npm test -- tests/unit/report-api.test.ts` |
| `tests/unit/report-explain.test.ts` | One-sentence line explanations (downgrade, routing, no lever), lever totals equal report savings, waterfall bars stack end to end | `npm test -- tests/unit/report-explain.test.ts` |
| `tests/unit/workload-draft.test.ts` | Draft reducer (line cap, invalid update rejected, persistence flag), schema issues mapped to per-field errors, presets reference priced models and pass validation | `npm test -- tests/unit/workload-draft.test.ts` |
| `tests/unit/intake-output.test.ts` | LLM output validation (valid, missing field, wrong type, negative number, bad enum, extra fields dropped, strict JSON schema), conversion to draft lines (brief example, alias marked inferred, clamping, rounding, no workload, 10-line cap, control characters), model-name resolution, prompt delimiters and tag defusing | `npm test -- tests/unit/intake-output.test.ts` |
| `tests/unit/intake-handler.test.ts` | `POST /api/intake`: happy path, bounded request, injected text stays data, disabled, empty, over 1,000 characters, oversized or malformed body, per-IP rate limit, **100 rapid requests stop at the daily cap**, settle to actual usage, fresh budget next UTC day, fail closed when the guard store is down, timeout, upstream error without leaking, invalid or truncated output, no workload | `npm test -- tests/unit/intake-handler.test.ts` |
| `tests/unit/guards.test.ts` | In-memory and Upstash guard stores (atomic reservation, refunds, window reset, Redis failures raise), client IP extraction | `npm test -- tests/unit/guards.test.ts` |
| `tests/unit/intake-evals.test.ts` | Eval set is well-formed and references priced models; eval checker catches wrong task type, wrong volume, missing error and leaked injection | `npm test -- tests/unit/intake-evals.test.ts` |

Manual, not in CI (spends real money, needs a key):

```bash
npm run eval:intake   # runs evals/intake-cases.json against INTAKE_* settings
```

Day 6 release gate:

```bash
RELEASE_CHECK=1 npm test
```
