import fs from "node:fs";
import path from "node:path";
import { MODEL_CATALOG, MODEL_CATALOG_GAPS } from "../src/data/models";
import { MODEL_TIER_PLACEMENTS } from "../src/data/model-tiers";

const root = process.cwd();

function write(fileName: string, content: string) {
  fs.writeFileSync(path.join(root, fileName), content, "utf8");
}

const pricingLines = [
  "# Pricing Sources",
  "",
  "Source-backed production prices are listed below. Entries marked `todo` are",
  "not production-catalog prices and are excluded from cost calculations.",
  "",
  "| Model | Provider | Size | Input / 1M | Output / 1M | Cache write / 1M | Cache read / 1M | Cache TTL (min) | Min prefix tokens | Batch discount | Batch stacks with cache | Reasoning model | Source | Checked | Status | Notes |",
  "| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | --- | --- | --- |",
];

for (const model of MODEL_CATALOG) {
  pricingLines.push(
    `| ${model.displayName} | ${model.provider} | ${model.sizeTier} | ${model.inputPer1M ?? "todo"} | ${model.outputPer1M ?? "todo"} | ${model.cacheWritePer1M ?? "null"} | ${model.cacheReadPer1M ?? "null"} | ${model.cacheTtlMinutes ?? "null"} | ${model.minCacheablePrefixTokens ?? "null"} | ${model.batchDiscountPct === null ? "null" : `${model.batchDiscountPct}%`} | ${model.batchStacksWithCache === null ? "null" : model.batchStacksWithCache} | ${model.isReasoningModel} | ${model.sourceUrl} | ${model.checkedDate} | ${model.verification} | ${model.pricingNotes ?? ""} |`,
  );
}

pricingLines.push(
  "",
  "## Catalog gaps",
  "",
  "| Provider | Missing size | Reason | Official source |",
  "| --- | --- | --- | --- |",
);
for (const gap of MODEL_CATALOG_GAPS) {
  pricingLines.push(
    `| ${gap.provider} | ${gap.sizeTier} | ${gap.reason} | ${gap.sourceUrl} |`,
  );
}

pricingLines.push(
  "",
  "## LLM intake model (operating cost, not a recommendation)",
  "",
  "The plain-English intake call is paid for by this project, so its price is",
  "needed to enforce the daily spend cap. Copy the model's price from the",
  "provider's official pricing page into the environment variables below and",
  "record the source here. Intake stays off until both prices are set.",
  "",
  "| Model (`INTAKE_MODEL`) | Input / 1M (`INTAKE_INPUT_PER_1M`) | Output / 1M (`INTAKE_OUTPUT_PER_1M`) | Official source | Checked |",
  "| --- | ---: | ---: | --- | --- |",
  "| to fill | to fill | to fill | to fill | to fill |",
);

write("PRICING_SOURCES.md", `${pricingLines.join("\n")}\n`);

const tierLines = [
  "# Model Tier Placements",
  "",
  "Unpriced models are marked `not_recommended` and do not enter production recommendations.",
  "",
  "| Model | Task | Tier | Evidence | Rationale | Judgment call |",
  "| --- | --- | --- | --- | --- | --- |",
];

for (const placement of MODEL_TIER_PLACEMENTS) {
  tierLines.push(
    `| ${placement.modelId} | ${placement.taskType} | ${placement.tier} | ${placement.evidenceUrl} | ${placement.rationale} | ${placement.isJudgmentCall ? "yes" : "no"} |`,
  );
}

write("MODEL_TIERS.md", `${tierLines.join("\n")}\n`);
