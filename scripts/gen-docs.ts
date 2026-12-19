import fs from "node:fs";
import path from "node:path";
import { MODEL_CATALOG } from "../src/data/models";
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
  "| Model | Provider | Size | Input / 1M | Output / 1M | Cache write / 1M | Cache read / 1M | Batch | Source | Checked | Status |",
  "| --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |",
];

for (const model of MODEL_CATALOG) {
  pricingLines.push(
    `| ${model.displayName} | ${model.provider} | ${model.sizeTier} | ${model.inputPer1M ?? "todo"} | ${model.outputPer1M ?? "todo"} | ${model.cacheWritePer1M ?? "todo"} | ${model.cacheReadPer1M ?? "todo"} | ${model.batchDiscountPct === null ? "todo" : `${model.batchDiscountPct}%`} | ${model.sourceUrl} | ${model.checkedDate} | ${model.verification} |`,
  );
}

write("PRICING_SOURCES.md", `${pricingLines.join("\n")}\n`);

const tierLines = [
  "# Model Tier Placements",
  "",
  "Placements marked `todo` do not enter production recommendations.",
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
