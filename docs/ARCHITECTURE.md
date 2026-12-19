# Architecture draft

## Report calculation flow

```mermaid
flowchart TD
  A[Workload input] --> B[Zod validation]
  B --> C[Pure calculateReport]
  C --> D[Stage 0 baseline]
  D --> E[Stage 1 eligible model change]
  E --> F[Stage 2 caching per stream]
  F --> G[Stage 3 batch on deferrable share]
  G --> H[Stage 4 20 percent Meterline]
  H --> I[Rounded line snapshots]
  I --> J[Report aggregate and status]
```

The cost engine has no I/O. Its price book and tier inputs are immutable data
or test fixtures. Server routes recompute submissions rather than trusting
client totals. The only AI call remains the plain-English intake endpoint.
