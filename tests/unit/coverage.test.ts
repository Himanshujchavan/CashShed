import { describe, expect, it } from "vitest";
import { MODEL_CATALOG_GAPS, getProductionModels } from "@/data/models";
import { findCoverageErrors } from "@/lib/data/coverage";

const models = getProductionModels();

describe("findCoverageErrors", () => {
  it("reports a removed model", () => {
    const remaining = models.filter((model) => model.id !== "gpt-6-luna");
    expect(findCoverageErrors(remaining, MODEL_CATALOG_GAPS)).toContain(
      "OpenAI: no verified small model or documented gap",
    );
  });

  it("accepts a documented gap", () => {
    const errors = findCoverageErrors(models, MODEL_CATALOG_GAPS);
    expect(errors.some((error) => error.startsWith("DeepSeek: no verified mid"))).toBe(false);
  });

  it("requires an open-weight model even when gaps are documented", () => {
    expect(findCoverageErrors([], MODEL_CATALOG_GAPS)).toContain(
      "no verified open-weight model",
    );
  });
});
