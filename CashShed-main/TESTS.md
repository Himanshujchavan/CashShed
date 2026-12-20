# Test inventory

| File | Coverage | Command |
| --- | --- | --- |
| `tests/unit/env.test.ts` | Server/client environment validation and the dummy build fallback | `npm test -- tests/unit/env.test.ts` |
| `tests/unit/schemas.test.ts` | Workload, intake, lead, and draft Zod contracts | `npm test -- tests/unit/schemas.test.ts` |
| `tests/unit/cost-engine.test.ts` | 27 deterministic engine cases across baseline, separate routing savings, RAG, long-context rates, cache/batch selection, Meterline, exact thresholds, seeded random invariants, independently priced top-3 options, and cache-aware model selection | `npm run test:engine` |
| `tests/unit/model-data.test.ts` | Catalog source/date validation, verified-model filtering, and complete evidence-backed task-tier matrix | `npm test -- tests/unit/model-data.test.ts` |
| `tests/unit/report-api.test.ts` | `POST /api/report`: schema-valid report, server-side recompute ignoring client totals, 400 bad JSON, 422 invalid workload, 422 unpriced model, 413 oversized body | `npm test -- tests/unit/report-api.test.ts` |
| `tests/unit/report-explain.test.ts` | One-sentence line explanations (downgrade, routing, no lever), lever totals equal report savings, waterfall bars stack end to end | `npm test -- tests/unit/report-explain.test.ts` |
| `tests/unit/workload-draft.test.ts` | Draft reducer (line cap, invalid update rejected, persistence flag), schema issues mapped to per-field errors, presets reference priced models and pass validation | `npm test -- tests/unit/workload-draft.test.ts` |

Day 6 release gate:

```bash
RELEASE_CHECK=1 npm test
```
