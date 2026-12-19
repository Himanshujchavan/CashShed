import type { Model } from "@/data/models";
import type { ModelTierPlacement } from "@/data/model-tiers";
import type { WorkloadLine } from "@/lib/schemas/workload";
import type { CostEngineConfig } from "@/lib/cost-engine";

export const fixturePriceBook: readonly Model[] = [
  {
    id: "fixture-frontier",
    provider: "Fixture",
    displayName: "Fixture Frontier",
    sizeTier: "flagship",
    inputPer1M: 10,
    outputPer1M: 30,
    cacheWritePer1M: null,
    cacheReadPer1M: null,
    cacheTtlMinutes: null,
    minCacheablePrefixTokens: null,
    batchDiscountPct: null,
    batchStacksWithCache: null,
    isReasoningModel: false,
    sourceUrl: "fixture",
    checkedDate: "fixture",
    verification: "todo",
  },
  {
    id: "fixture-good",
    provider: "Fixture",
    displayName: "Fixture Good",
    sizeTier: "mid",
    inputPer1M: 5,
    outputPer1M: 15,
    cacheWritePer1M: null,
    cacheReadPer1M: null,
    cacheTtlMinutes: null,
    minCacheablePrefixTokens: null,
    batchDiscountPct: null,
    batchStacksWithCache: null,
    isReasoningModel: false,
    sourceUrl: "fixture",
    checkedDate: "fixture",
    verification: "todo",
  },
  {
    id: "fixture-budget",
    provider: "Fixture",
    displayName: "Fixture Budget",
    sizeTier: "small",
    inputPer1M: 2,
    outputPer1M: 6,
    cacheWritePer1M: 0.50,
    cacheReadPer1M: 0.20,
    cacheTtlMinutes: 10,
    minCacheablePrefixTokens: 500,
    batchDiscountPct: 50,
    batchStacksWithCache: false,
    isReasoningModel: false,
    sourceUrl: "fixture",
    checkedDate: "fixture",
    verification: "todo",
  },
  {
    id: "fixture-current",
    provider: "Fixture",
    displayName: "Fixture Current",
    sizeTier: "mid",
    inputPer1M: 20,
    outputPer1M: 50,
    cacheWritePer1M: 5,
    cacheReadPer1M: 1,
    cacheTtlMinutes: 10,
    minCacheablePrefixTokens: 100,
    batchDiscountPct: 25,
    batchStacksWithCache: true,
    isReasoningModel: false,
    sourceUrl: "fixture",
    checkedDate: "fixture",
    verification: "todo",
  },
];

export const fixtureTiers: readonly ModelTierPlacement[] = [
  ...fixturePriceBook.flatMap((model) =>
    ([
      "classification",
      "extraction",
      "summarization",
      "rag",
      "chat",
      "coding",
      "agentic",
    ] as const).map((taskType) => ({
      modelId: model.id,
      taskType,
      tier:
        model.id === "fixture-frontier"
          ? ("frontier" as const)
          : model.id === "fixture-good"
            ? ("good_enough" as const)
            : model.id === "fixture-budget"
              ? ("budget_ok" as const)
              : ("good_enough" as const),
      evidenceUrl: "fixture",
      rationale: "Synthetic round-number fixture only.",
      isJudgmentCall: false,
    })),
  ),
];

export const fixtureConfig: CostEngineConfig = {
  meterlineDiscount: 0.20,
  routingEasyShare: {
    classification: 0.5,
    extraction: 0.5,
    summarization: 0.2,
    rag: 0.2,
    chat: 0.1,
    coding: 0.05,
    agentic: 0,
  },
  priceBookVersion: "fixture-2026-12-19",
  engineVersion: "fixture-1.0.0",
};

export function fixtureLine(
  changes: Partial<WorkloadLine> = {},
): WorkloadLine {
  return {
    id: "fixture-line",
    name: "Fixture workload",
    taskType: "chat",
    currentModelId: "fixture-current",
    requestsPerMonth: 100_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 100,
    sharedPrefixTokens: 500,
    deferrable24hShare: 0.2,
    qualityRequirement: "good_enough",
    ...changes,
  };
}
