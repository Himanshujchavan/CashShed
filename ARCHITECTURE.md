# Architecture draft

## Report calculation flow

```mermaid
flowchart TD
  A[Workload input] --> B[Zod validation]
  B --> C[Pure calculateReport]
  C --> D[Stage 0 baseline]
  D --> E[Stage 1 downgrade or routing]
  E --> F[Stage 2 caching per stream]
  F --> G[Stage 3 batch on deferrable share]
  G --> H[Stage 4 20 percent Meterline]
  H --> I[Rounded line snapshots]
  I --> J[Report aggregate and status]
```

The cost engine has no I/O. Its price book and tier inputs are immutable data
or test fixtures. Server routes recompute submissions rather than trusting
client totals. The only AI call remains the plain-English intake endpoint.
When cache and batch do not stack for a stream, the engine applies the larger
of the two independent savings estimates and credits only that lever.

## Request flow (Day 3)

```mermaid
flowchart LR
  F[Workload form] -->|Zod parse| C[POST /api/report]
  C -->|size cap + Zod + priced-model check| E[buildReport]
  E --> R[ReportResult JSON]
  R -->|schema re-validated in browser| V[ReportView]
```

- The browser sends only workload inputs. The route validates them, rejects
  models that are not in the verified price book, and recomputes everything
  with `buildReport`, so totals can never come from the client.
- The model change is chosen by cost after caching and batch, so the
  recommendation always matches the cheapest row in the options table.
- Each top-3 option is priced as the sole destination for the line. It is not
  re-routed or re-downgraded.
- Rate limiting and the daily spend cap arrive with the intake endpoint (Day 4).
  `/api/report` makes no LLM call, so it cannot spend LLM budget.
