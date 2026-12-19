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
