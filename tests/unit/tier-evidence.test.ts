import { describe, expect, it } from "vitest";
import { MODEL_TIER_PLACEMENTS } from "@/data/model-tiers";
import { getProductionModels } from "@/data/models";
import { CHAT_EVIDENCE, GENERAL_EVIDENCE } from "@/data/tier-evidence";

describe("tier evidence", () => {
  it("never recommends a model the source does not list", () => {
    for (const placement of MODEL_TIER_PLACEMENTS) {
      const source = placement.taskType === "chat" ? CHAT_EVIDENCE : GENERAL_EVIDENCE;
      if (source.scores[placement.modelId] === undefined) {
        expect(placement.tier).toBe("not_recommended");
      }
    }
  });

  it("has no score for a model that left the catalog", () => {
    const ids = new Set(getProductionModels().map((model) => model.id));
    for (const source of [CHAT_EVIDENCE, GENERAL_EVIDENCE]) {
      expect(Object.keys(source.scores).filter((id) => !ids.has(id))).toEqual([]);
    }
  });
});
