# Test inventory

| File | Coverage | Command |
| --- | --- | --- |
| `tests/unit/env.test.ts` | Server/client environment validation and the dummy build fallback | `npm test -- tests/unit/env.test.ts` |
| `tests/unit/schemas.test.ts` | Workload, intake, lead, and draft Zod contracts | `npm test -- tests/unit/schemas.test.ts` |
| `tests/unit/cost-engine.test.ts` | 22 deterministic engine cases across baseline, separate routing savings, RAG, long-context rates, cache/batch selection, Meterline, exact thresholds, and seeded random invariants | `npm run test:engine` |
| `tests/unit/model-data.test.ts` | Catalog source/date validation, verified-model filtering, and complete evidence-backed task-tier matrix | `npm test -- tests/unit/model-data.test.ts` |

Day 6 release gate:

```bash
RELEASE_CHECK=1 npm test
```
