# Dev Notes

Raw material for `RETRO.md`, appended at the end of each day.

## Day 3

- Top-3 options bug: `lineTopOptions` treated every candidate as the current
  model and then re-downgraded it, so all options showed the same cost. Found
  by running the real catalog through `buildReport`, not by the fixture tests,
  which only checked that the current model was present. Fixed by pricing each
  candidate as the sole stream; regression tests added.
- Recommendation mismatch: downgrade target was chosen by raw list price, so
  "Nightly ticket tagging" recommended Mistral 5 Nano ($11.70) while Claude
  Haiku 5.5 ($6.00) was cheaper after batch and caching. Now ranked by cost
  after levers.
- Lint rule `react-hooks/immutability` rejected a mutating accumulator in the
  chart component; moved the waterfall math into a pure `buildLadderRows`.
- Builder split from one 580-line component into a reducer module, a
  persistence hook, field primitives, a line fieldset, and a request hook.
- Sandbox note: `next build` needs Google Fonts access (`next/font/google`).
  Offline builds fail; this is environmental, not a code fault.

## Day 4

- Sandbox note: no live LLM key was available, so the prompt has only been run
  against a mocked provider. `PROMPTS.md` failure log is intentionally empty
  until `npm run eval:intake` is run for real.
- Bug found by driving the UI (not by unit tests): the model select is disabled
  until a provider is chosen, so after a failed submit focus could not land on
  the missing-model error. Focus now goes to the provider select.
- Bug found the same way: editing input tokens always sent the shared-prefix
  value along, which cleared that field's Inferred badge though the person
  never touched it. Extracted `inputTokensChange` so it only changes the prefix
  when it would exceed the new input size.
- Mutation check: removing the cap comparison in the memory store failed 4
  tests, confirming the 100-request flood test is not vacuous.
- A too-broad alias pattern (`sol`) would have mapped "Upstage Solar" to GPT-6.2
  Sol; tightened to require a `gpt` prefix or the exact word and added a test.
- ESLint `react-hooks/set-state-in-effect` rejected a focus-the-review effect;
  replaced with a focus-on-mount ref callback and a keyed component.
