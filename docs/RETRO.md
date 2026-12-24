# RETRO

## 1. The hardest bug you hit, and how you found it

The hardest bug was in the top-3 model options. Every option in the comparison showed the same cost, which made the feature useless. My unit tests were passing, because the fixture tests only checked that the current model appeared in the list. They never checked that each option had its own price, so the bug could not show up there.

I found it by running the real catalog through `buildReport` instead of the fixture. The function that builds the options treated every candidate as if it were the current model, and then ran the downgrade step on it a second time. So every candidate ended up priced the same way.

The fix was to price each candidate as the only stream on that line, using that model's own prices, and to stop the second downgrade. I added regression tests that check each option is priced on its own and that the current model's cost stays above the cheaper options.

What I took from it: a test that only checks that something is present can pass while the output is wrong. Since then I check real catalog data end to end, not only fixtures. The bug also taught me to be suspicious when a comparison looks too tidy, because identical numbers across options were the first sign that something upstream was being reused.

## 2. A decision you reversed during the week, and what changed your mind

I changed how the engine picks the model to move to. At first I chose the downgrade target by raw list price: the cheapest per-token model that met the quality requirement. It looked reasonable and passed my tests.

What changed my mind was a real example in the app. For the "Nightly ticket tagging" workload, the engine recommended Mistral 5 Nano, which cost $11.70 a month for that line. But Claude Haiku 5.5 would have cost $6.00 once batch pricing and caching were applied. The model with the lower sticker price was the more expensive choice for that workload. A reader who manages an LLM budget would spot that immediately and stop trusting the tool.

So I switched to ranking eligible models by their cost after caching and batch. I added a test called "recommends the model that is cheapest after caching, not by list price" so the old behaviour cannot come back. The decision matters because the product is only useful if each recommendation can be defended with numbers, and a recommendation that loses to another model on the same page is not defensible.

## 3. How your intake prompt evolved: one input that broke an early version and how you fixed it

My intake had two ambiguity problems. The first was an input like "a nightly job that tags 200k tickets". It does not say whether 200k is per night or per month. The app now reads that as 200,000 requests per month, lists it under assumptions, and the review screen marks the value as Inferred so the person can correct it before any cost is calculated.

The second problem was model names. A phrase such as "GPT-4-class" has to be mapped to a current model in the catalog. I used alias patterns, and one of them, `sol`, was too broad. It would have mapped "Upstage Solar" to GPT-6.2 Sol. I caught it while checking the mapping, tightened the pattern so it needs a `gpt` prefix or the exact word, and added a test for it.

One honest limit: as of my Day 4 notes, the prompt had only been run against a mocked provider, not a live model, so the failure log in `PROMPTS.md` was empty at that point. The problems above come from testing the mapping and the review flow, not from a recorded live run. The safeguard I rely on is that any wrong guess is visible and editable in the review screen before it reaches the cost engine.

## 4. How you used AI coding tools

I used three kinds of AI help. GitHub Copilot is listed as a co-author on four of my Dec 19 commits, covering the cost engine, the workload builder and the pricing checklist. I used Claude to plan the six-day schedule, write and tighten the build prompt, review the repository after each stage, and draft documents such as the README, landing copy and metrics. An AI coding assistant also applied fixes to the repository from those reviews.

I did not trust AI with prices, benchmark scores or model names. Those had to be copied from official pages, for example confirming on Anthropic's pricing page that the 5.6 models cost the same as 5.5, and moving open-weight pricing to Together AI after checking its official models table.

One time AI was wrong and checking caught it: an AI-drafted README said tier placements came from leaderboard mirrors in `src/data/tier-evidence.ts`, but that file did not exist and `model-tiers.ts` still said "Provisional". The same draft implied the eval script needed an `EVAL_CONFIRM` flag that the code did not have. Checking each claim against the repository found both, and I removed them. Another time, advice to use three Llama sizes on Together was out of date, because its official table no longer lists Llama, so I used its current models.

## 5. Self-rating from 1 to 10, with one sentence of reasoning each

| Dimension | Score (1–10) | One-sentence reason |
|---|---|---|
| Discipline | 9 | I committed on 6 distinct days and logged decisions, but I skipped Dec 21 and several commit messages ("day3", "edit ui") are too vague. |
| Code quality | 8 | Lint, type-check and 145 tests pass, and the engine is pure and typed, though the main engine file is long. |
| Design sense | 7 | The results page covers the required elements with plain CSS bars, but I did not spend time on visual polish. |
| Problem-solving | 8 | I found the top-3 and ranking problems by testing with real data instead of trusting the fixtures. |
| Product thinking | 7 | The tool says "already efficient" instead of inventing savings, but I started customer calls late and the tier evidence is still a weak spot. |
