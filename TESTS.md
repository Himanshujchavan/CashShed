# Test inventory

| File | Coverage | Command |
| --- | --- | --- |
| `tests/unit/env.test.ts` | Server/client environment validation and the dummy build fallback | `npm test -- tests/unit/env.test.ts` |
| `tests/unit/schemas.test.ts` | Workload, intake, lead, and draft Zod contracts | `npm test -- tests/unit/schemas.test.ts` |
| `tests/unit/cost-engine.test.ts` | 17 deterministic cost-engine fixtures across baseline, lever stacking, routing/downgrade, caching, batching, Meterline, thresholds, and seeded random invariants | `npm run test:engine` |

Day 6 release gate:

```bash
RELEASE_CHECK=1 npm test
```
