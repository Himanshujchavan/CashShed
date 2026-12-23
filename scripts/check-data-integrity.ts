import {
  MODEL_CATALOG,
  MODEL_CATALOG_GAPS,
  getProductionModels,
} from "../src/data/models";
import { MODEL_TIER_PLACEMENTS } from "../src/data/model-tiers";
import { findCoverageErrors } from "../src/lib/data/coverage";
import { TASK_TYPES } from "../src/lib/schemas/workload";

const releaseCheck = process.env.RELEASE_CHECK === "1";
const productionModels = getProductionModels(MODEL_CATALOG);
const errors: string[] = [];

if (productionModels.length === 0) {
  errors.push(
    "no verified production models are available; source-backed catalog data is required",
  );
}

errors.push(...findCoverageErrors(productionModels, MODEL_CATALOG_GAPS));

const provisionalCount = MODEL_TIER_PLACEMENTS.filter((placement) =>
  placement.rationale.includes("Provisional"),
).length;
if (provisionalCount > 0) {
  errors.push(`${provisionalCount} tier placements are still provisional`);
}

for (const model of MODEL_CATALOG) {
  if (
    model.verification === "verified" &&
    (model.sourceUrl === "todo" || model.checkedDate === "todo")
  ) {
    errors.push(`${model.id}: verified model is missing source or checked date`);
  }
  for (const taskType of TASK_TYPES) {
    const placements = MODEL_TIER_PLACEMENTS.filter(
      (placement) =>
        placement.modelId === model.id && placement.taskType === taskType,
    );
    if (placements.length !== 1) {
      errors.push(`${model.id}: expected one tier placement for ${taskType}`);
      continue;
    }
    const [placement] = placements;
    if (!placement || !URL.canParse(placement.evidenceUrl)) {
      errors.push(`${model.id}: missing tier evidence for ${taskType}`);
    }
  }
}

if (errors.length > 0) {
  const message = `Data integrity: ${errors.join("; ")}`;
  if (releaseCheck) {
    console.error(message);
    process.exit(1);
  }
  console.warn(`${message} (warn-only before RELEASE_CHECK=1)`);
} else {
  console.log(
    `Data integrity passed: ${productionModels.length} verified production models`,
  );
}
