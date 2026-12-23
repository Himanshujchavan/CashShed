# Pricing Sources

Source-backed production prices are listed below. Entries marked `todo` are
not production-catalog prices and are excluded from cost calculations.

| Model | Provider | Size | Input / 1M | Output / 1M | Cache write / 1M | Cache read / 1M | Cache TTL (min) | Min prefix tokens | Batch discount | Batch stacks with cache | Reasoning model | Source | Checked | Status | Notes |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | --- | --- | --- |
| GPT-6.2 Sol | OpenAI | flagship | 2 | 10 | 2.5 | 0.1 | 30 | 1024 | 50% | null | true | https://developers.openai.com/api/docs/models/gpt-6.2-sol | 2026-12-19 | verified | Short-context rates; long-context rates apply above 272,000 input tokens. |
| GPT-6.1 Terra | OpenAI | mid | 2 | 10 | 2.5 | 0.1 | 30 | 1024 | 50% | null | true | https://developers.openai.com/api/docs/models/gpt-6.1-terra | 2026-12-19 | verified | Short-context rates; long-context rates apply above 272,000 input tokens. |
| GPT-6 Luna | OpenAI | small | 0.2 | 1 | 0.25 | 0.02 | 30 | 1024 | 50% | null | true | https://developers.openai.com/api/docs/models/gpt-6-luna | 2026-12-19 | verified | Short-context rates; long-context rates apply above 272,000 input tokens. |
| Claude Opus 5.6 | Anthropic | flagship | 4 | 20 | 5 | 0.2 | 5 | 512 | 50% | true | true | https://platform.claude.com/docs/en/about-claude/pricing | 2026-12-23 | verified | Cache pricing and TTL: https://platform.claude.com/docs/en/build-with-claude/prompt-caching |
| Claude Sonnet 5.6 | Anthropic | mid | 2 | 10 | 2.5 | 0.1 | 5 | 512 | 50% | true | true | https://platform.claude.com/docs/en/about-claude/pricing | 2026-12-23 | verified | Cache pricing and TTL: https://platform.claude.com/docs/en/build-with-claude/prompt-caching |
| Claude Haiku 5.5 | Anthropic | small | 0.1 | 0.5 | 0.125 | 0.01 | 5 | 512 | 50% | true | true | https://platform.claude.com/docs/en/models/haiku-5-5/overview | 2026-12-23 | verified | Rates are for prompts up to 100,000 tokens. Above that threshold, input is $0.50 and output is $2.50 per million tokens. |
| Gemini 3.1 Pro Preview | Google Gemini | flagship | 2 | 12 | null | null | null | null | null | null | true | https://ai.google.dev/gemini-api/docs/gemini-3 | 2026-12-19 | verified | Standard rates for prompts under 200,000 tokens; above that threshold input is $4 and output is $18 per million. Context-cache storage pricing is time-based and is not modeled by the current engine. |
| Gemini 3.8 Flash | Google Gemini | mid | 0.75 | 3.75 | null | null | null | null | null | null | true | https://cloud.google.com/model-garden/pricing | 2026-12-19 | verified | Google documents these as introductory rates through 2026-12-31; standard rates become $1.50/$7.50 per million input/output tokens on 2027-01-01. Context-cache storage pricing is time-based and not modeled. |
| Gemini 3.1 Flash-Lite | Google Gemini | small | 0.25 | 1.5 | null | null | null | null | null | null | true | https://ai.google.dev/gemini-api/docs/gemini-3 | 2026-12-19 | verified | Gemini API pricing distinguishes audio inputs; these text-token prices apply to text workload estimates. Context-cache storage pricing is time-based and not modeled. |
| Mistral Large 4 | Mistral | flagship | 0.7 | 2.1 | null | 0.07 | null | null | null | null | true | https://docs.mistral.ai/inference/pricing | 2026-12-19 | verified | Official table shows cached-input price, but separate cache-write price, TTL, and minimum prefix are not stated in the retrieved pricing documentation. |
| Mistral 5 Flash | Mistral | mid | 0.21 | 0.6 | null | 0.025 | null | null | null | null | true | https://docs.mistral.ai/inference/pricing | 2026-12-19 | verified | Official table shows cached-input price, but separate cache-write price, TTL, and minimum prefix are not stated in the retrieved pricing documentation. |
| Mistral 5 Nano | Mistral | small | 0.105 | 0.3 | null | 0.0125 | null | null | null | null | true | https://docs.mistral.ai/inference/pricing | 2026-12-19 | verified | Official table shows cached-input price, but separate cache-write price, TTL, and minimum prefix are not stated in the retrieved pricing documentation. |
| DeepSeek V4 Pro 0813 | DeepSeek | flagship | 1.32 | 3.96 | null | 0.044 | null | null | null | null | true | https://api-docs.deepseek.com/quick_start/pricing/ | 2026-12-19 | verified | Uses documented peak rates; off-peak input/output are $0.66/$1.98 per million. Only two priced model families are listed in the official API pricing source. |
| DeepSeek V4.1 Flash 1017 | DeepSeek | small | 0.3 | 1.2 | null | 0.006 | null | null | null | null | true | https://api-docs.deepseek.com/quick_start/pricing/ | 2026-12-19 | verified | Uses documented peak rates; off-peak input/output are $0.15/$0.60 per million. Only two priced model families are listed in the official API pricing source. |
| Llama 3.3 70B (Groq Enterprise) | Groq | flagship | todo | todo | null | null | null | null | null | null | false | https://console.groq.com/docs/models | 2026-12-19 | todo | Groq's current model listing says Contact Sales for token rates. |
| Llama 3.1 8B Instant (Groq Enterprise) | Groq | small | todo | todo | null | null | null | null | null | null | false | https://console.groq.com/docs/models | 2026-12-19 | todo | Groq's current model listing says Contact Sales for token rates. |
| Kimi K3.1 Pro | Together AI | flagship | 2 | 10 | null | 0.2 | null | null | null | null | true | https://docs.together.ai/docs/serverless/models | 2026-12-23 | verified | Open weights under the Kimi K3.1 Pro License. Flagship is a judgment call: Kimi K3 costs more ($3/$15), but K3.1 Pro is the newer release. Serverless caching is automatic and best-effort with no stated write price, lifetime or minimum prefix, so no caching credit is applied. Not listed as batch-discounted. |
| GLM-5.3 | Together AI | mid | 1.26 | 3.96 | null | 0.234 | null | null | null | null | true | https://docs.together.ai/docs/serverless/models | 2026-12-23 | verified | Open weights under the custom GLM-5.3 License. Mid is a judgment call based on price and size. Serverless caching is automatic and best-effort with no stated write price, lifetime or minimum prefix, so no caching credit is applied. Not listed as batch-discounted. |
| GLM-5.3 Flash | Together AI | small | 0.15 | 0.5 | null | 0.03 | null | null | null | null | true | https://docs.together.ai/docs/serverless/models | 2026-12-23 | verified | Open weights under the MIT License. Small is a judgment call: chosen over MiniMax M3.1 Flash for its lower output price. Serverless caching is automatic and best-effort with no stated write price, lifetime or minimum prefix, so no caching credit is applied. Not listed as batch-discounted. |

## Catalog gaps

| Provider | Missing size | Reason | Official source |
| --- | --- | --- | --- |
| DeepSeek | mid | The official API pricing page lists only DeepSeek V4 Pro and V4.1 Flash model families. | https://api-docs.deepseek.com/quick_start/pricing/ |

## LLM intake model (operating cost, not a recommendation)

The plain-English intake call is paid for by this project, so its price is
needed to enforce the daily spend cap. Copy the model's price from the
provider's official pricing page into the environment variables below and
record the source here. Intake stays off until both prices are set.

| Model (`INTAKE_MODEL`) | Input / 1M (`INTAKE_INPUT_PER_1M`) | Output / 1M (`INTAKE_OUTPUT_PER_1M`) | Official source | Checked |
| --- | ---: | ---: | --- | --- |
| to fill | to fill | to fill | to fill | to fill |
