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
  evidenceUrl: z.string(),
  rationale: z.string(),
  isJudgmentCall: z.boolean(),
});
export type ModelTierPlacement = z.infer<typeof ModelTierPlacementSchema>;

export function makeTodoTierPlacements(
  models: readonly Model[] = MODEL_CATALOG,
): readonly ModelTierPlacement[] {
  return models.flatMap((model) =>
    TASK_TYPES.map((taskType: TaskType) => ({
      modelId: model.id,
      taskType,
      tier: "not_recommended" as const,
      evidenceUrl: "todo",
      rationale:
        "Placeholder tier; no source-backed quality evidence or judgment has been supplied.",
      isJudgmentCall: true,
    })),
  );
}

export const MODEL_TIER_PLACEMENTS: readonly ModelTierPlacement[] =
  makeTodoTierPlacements();
