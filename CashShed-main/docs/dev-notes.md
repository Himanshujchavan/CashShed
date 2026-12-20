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
