import { describe, expect, it } from "vitest";
import {
  getProductionModels,
  MODEL_CATALOG,
  MODEL_CATALOG_GAPS,
  ModelSchema,
} from "@/data/models";
import { MODEL_TIER_PLACEMENTS } from "@/data/model-tiers";
import { TASK_TYPES } from "@/lib/schemas/workload";

describe("model price book and tiers", () => {
  it("validates every catalog row and requires a real source URL", () => {
    for (const model of MODEL_CATALOG) {
      expect(ModelSchema.safeParse(model).success, model.id).toBe(true);
    }
  });

  it("excludes unpriced models from the production selector", () => {
    const productionModels = getProductionModels();
    expect(productionModels.length).toBeGreaterThan(0);
    expect(
      productionModels.every(
        (model) =>
          model.verification === "verified" &&
          model.inputPer1M !== null &&
          model.outputPer1M !== null,
      ),
    ).toBe(true);
    expect(productionModels.some((model) => model.provider === "Groq")).toBe(
      false,
    );
  });

  it("has one evidence-backed tier placement for every model and task", () => {
    for (const model of MODEL_CATALOG) {
      for (const taskType of TASK_TYPES) {
        const placements = MODEL_TIER_PLACEMENTS.filter(
          (placement) =>
            placement.modelId === model.id &&
            placement.taskType === taskType,
        );
        expect(placements).toHaveLength(1);
        expect(URL.canParse(placements[0]?.evidenceUrl ?? "")).toBe(true);
        expect(placements[0]?.isJudgmentCall).toBe(true);
      }
    }
  });

  it("records the unresolved provider lineup gaps instead of inventing models", () => {
    expect(MODEL_CATALOG_GAPS.map((gap) => gap.provider)).toEqual([
      "DeepSeek",
      "Groq",
    ]);
  });
});
