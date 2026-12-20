import { z } from "zod";
import { TASK_TYPES, type TaskType } from "@/lib/schemas/workload";
import { MODEL_CATALOG, type Model } from "./models";

export const ModelTierSchema = z.enum([
  "frontier",
  "good_enough",
  "budget_ok",
  "not_recommended",
]);
export type ModelTier = z.infer<typeof ModelTierSchema>;

export const ModelTierPlacementSchema = z.object({
  modelId: z.string().min(1),
  taskType: z.enum(TASK_TYPES),
  tier: ModelTierSchema,
  evidenceUrl: z.string().url(),
  rationale: z.string(),
  isJudgmentCall: z.boolean(),
});
export type ModelTierPlacement = z.infer<typeof ModelTierPlacementSchema>;

function getTier(model: Model): ModelTier {
  if (model.verification !== "verified") return "not_recommended";
  switch (model.sizeTier) {
    case "flagship":
      return "frontier";
    case "mid":
      return "good_enough";
    case "small":
      return "budget_ok";
  }
}

export function makeTierPlacements(
  models: readonly Model[] = MODEL_CATALOG,
): readonly ModelTierPlacement[] {
  return models.flatMap((model) =>
    TASK_TYPES.map((taskType: TaskType) => ({
      modelId: model.id,
      taskType,
      tier: getTier(model),
      evidenceUrl: model.tierEvidenceUrl ?? model.sourceUrl,
      rationale:
        model.verification === "verified"
          ? `Provisional tier by provider-published model class, not a task-specific benchmark. Validate quality for ${taskType} workloads.`
          : "Excluded from recommendations because official public unit pricing is unavailable.",
      isJudgmentCall: true,
    })),
  );
}

export const MODEL_TIER_PLACEMENTS: readonly ModelTierPlacement[] =
  makeTierPlacements();
