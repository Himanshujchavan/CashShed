# Pricing and model-tier research checklist

Do not add a price or tier placement to the production catalog until its
official source has been supplied and checked. Keep unverified entries out of
`src/data/models.ts`; synthetic prices belong only in test/dev fixtures.

## Required model pricing fields

Collect one source-backed row for each provider's flagship, mid, and smallest
model. Paste the relevant official pricing text and its URL before transcription.

| Field | Required evidence |
| --- | --- |
| `id` | Stable catalog ID and provider model ID |
| `provider` | Provider name |
| `displayName` | Public model name as shown by provider |
| `sizeTier` | `flagship`, `mid`, or `small` |
| `inputPer1M`, `outputPer1M` | USD per 1 million text tokens; record modality or tier qualifications |
| `cacheWritePer1M`, `cacheReadPer1M` | USD per 1 million tokens, or explicit `null` when unsupported |
| `cacheTtlMinutes`, `minCacheablePrefixTokens` | Documented limits, or `null` when unsupported/undocumented |
| `batchDiscountPct` | Documented discount percentage, or `null` when unsupported/unknown |
| `batchStacksWithCache` | `true` only with explicit evidence; `false` if ruled out; `null` if unknown |
| `isReasoningModel` | Whether hidden reasoning tokens are billed as output |
| `sourceUrl`, `checkedDate` | Exact official URL and date checked |
| `verification` | `verified` only after all applicable values are source-backed; otherwise `todo` |

If a value is absent, ambiguous, modality-specific, or unclear about units, do
not infer it. Record the uncertainty and leave the entry unverified.

## Provider collection status

For each provider below, supply the pricing source text and URL for all three
model sizes. The hosted open-weight provider is intentionally not selected yet.

| Provider | Flagship | Mid | Small | Official pricing source supplied |
| --- | --- | --- | --- | --- |
| OpenAI | Pending | Pending | Pending | No |
| Anthropic | Pending | Pending | Pending | No |
| Google Gemini | Pending | Pending | Pending | No |
| Mistral | Pending | Pending | Pending | No |
| DeepSeek | Pending | Pending | Pending | No |
| Hosted open-weight (Groq or Together; choose one) | Pending | Pending | Pending | No |

## Tier evidence checklist

For every catalog model, collect one evidence-backed placement for each task
type: `classification`, `extraction`, `summarization`, `chat`, `coding`, and
`agentic`.

| Field | Required value |
| --- | --- |
| `modelId` | ID matching a verified production model |
| `taskType` | One of the six task types above |
| `tier` | `frontier`, `good_enough`, `budget_ok`, or `not_recommended` |
| `evidenceUrl` | Source supporting the quality/capability placement |
| `rationale` | Concise evidence-based explanation |
| `isJudgmentCall` | `true` when the placement is an informed judgment rather than directly stated evidence |

Do not describe a judgment call as a benchmark result. Every placement still
needs an evidence URL; unsupported placements remain `todo` and are excluded
from production recommendations.

## Intake model

The intake model is not production-ready until its exact model ID, official
input/output prices, structured-output support, source URLs, and checked date
are recorded. Any synthetic average price is restricted to test/dev fixtures
and must never be used for a production estimate or budget reservation.
