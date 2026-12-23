import { z } from "zod";
import { TASK_TYPES, type TaskType } from "@/lib/schemas/workload";
import { MODEL_CATALOG, type Model } from "./models";
import { CHAT_EVIDENCE, CHECKED, GENERAL_EVIDENCE } from "./tier-evidence";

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

function placeModel(model: Model, taskType: TaskType): ModelTierPlacement {
  const source = taskType === "chat" ? CHAT_EVIDENCE : GENERAL_EVIDENCE;
  const base = { modelId: model.id, taskType, evidenceUrl: source.url };

  if (model.verification !== "verified") {
    return {
      ...base,
      tier: "not_recommended",
      rationale: "Excluded: no verified public unit pricing.",
      isJudgmentCall: false,
    };
  }

  const score = source.scores[model.id];
  if (score === undefined) {
    return {
      ...base,
      tier: "not_recommended",
      rationale: `No public evidence found: not listed on ${source.name} as of ${CHECKED}.`,
      isJudgmentCall: true,
    };
  }

  const { floors } = source;
  const tier: ModelTier =
    score >= floors.frontier
      ? "frontier"
      : score >= floors.good_enough
        ? "good_enough"
        : score >= floors.budget_ok
          ? "budget_ok"
          : "not_recommended";

  return {
    ...base,
    tier,
    rationale: `Scored ${score} on ${source.name} as of ${CHECKED}.`,
    // Only chat is measured directly. Other tasks rely on a composite proxy.
    isJudgmentCall: taskType !== "chat",
  };
}

export function makeTierPlacements(
  models: readonly Model[] = MODEL_CATALOG,
): readonly ModelTierPlacement[] {
  return models.flatMap((model) =>
    TASK_TYPES.map((taskType) => placeModel(model, taskType)),
  );
}

export const MODEL_TIER_PLACEMENTS: readonly ModelTierPlacement[] =
  makeTierPlacements();
