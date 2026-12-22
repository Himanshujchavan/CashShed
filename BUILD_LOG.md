# Day 4 Build Log

The Day 4 intake prompt and review/edit flow have been applied to the uploaded
repository. The updated repository was packaged as `CashShed-main_1-day4.zip`
with the same folder structure as the upload.

## Prompt and extraction

- The system prompt treats text inside `<description>` tags as untrusted data
  and instructs the model not to follow instructions in it. User-supplied
  description tags are replaced before the text is wrapped.
- Each workload includes `inferred_fields`. The conversion code marks values
  the model silently defaulted, and marks model names resolved through an alias
  as inferred.
- Ambiguous phrases are made visible in assumptions. For example, “200k
  tickets nightly” is interpreted as 200,000 requests per month. A phrase such
  as “GPT-4-class” is mapped to a current OpenAI model and shown as inferred.
- `PROMPTS.md` records the full prompt, output schema, request settings,
  rationale, and prompt-version history.
- The live-run failure log is intentionally empty: no real model call was
  available to identify a genuine early failure. Do not invent an entry.

To run the manual evaluation against a real provider, configure the `INTAKE_*`
environment variables and run:

```bash
npm run eval:intake
```

The runner checks 13 cases, including typos, a missing model name, multiple
workloads, off-topic input, and prompt-injection attempts. Record the first
failure from a real run, fix the prompt as needed, and add the input, failure,
and fix to the history in `PROMPTS.md`.

## Review and edit flow

- The intake text box appears above the manual form and displays a character
  counter capped at 1,000 characters.
- Extracted workloads appear in the existing editable fieldsets. An amber
  “Check what we read” box presents warnings and assumptions.
- Inferred badges appear beside estimated fields and clear when that field is
  edited.
- Intake does not calculate costs; the person must press **Calculate savings**.
- All nine error codes map to plain-language messages. The AI-off message is:
  “AI intake is unavailable right now. Enter your workload below.”
- When intake is disabled, that message replaces the text box and the manual
  flow remains available.

## Spend safety

The daily spend cap uses one atomic Redis reservation, preventing concurrent
requests from exceeding the cap. Intake refuses the request if Redis is
unavailable rather than making an unguarded model call. A mocked test confirms
that a flood of 100 simultaneous requests is stopped by the cap.

## Browser verification

The real application route and UI were exercised locally against a fake LLM
provider. The extraction, inferred badges, focus movement to the review box,
error alert without provider-text leakage, rate-limit message, and AI-off path
were verified. The AI-off path made zero provider calls.

That run found two bugs, both fixed with tests:

- After a failed submit, focus could not reach a missing-model error because
  the model dropdown is disabled until a provider is selected. Focus now moves
  to the provider selector. This issue originated on Day 3.
- Editing input tokens cleared the inferred badge on the shared-prefix field
  even when that field had not been edited. The field now remains inferred
  unless its own value changes.

## Verification reported

Types and lint are clean, all 130 tests pass, the production build succeeds,
and the documentation generator reproduces the committed docs. The live
provider evaluation remains outstanding.

## Before relying on live intake

- Intake stays disabled until `INTAKE_INPUT_PER_1M` and
  `INTAKE_OUTPUT_PER_1M` are configured. Use the provider’s official pricing
  page; the spend cap depends on these prices. Fill in the corresponding row
  in `PRICING_SOURCES.md`.
- No real provider has been tested. Some providers or models may reject
  `max_completion_tokens` or `temperature`; check their accepted parameter
  names if the first live call returns an upstream error.
- Day 3 carry-overs remain open: quality tiers are provisional, there is no
  priced open-weight provider (only five providers are priced), and the
  Meterline call-to-action still needs its button as part of Day 5 lead capture.
