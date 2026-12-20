import {
  HIGH_SAVINGS_USD,
  MIN_SAVINGS_USD,
  ROUTING_EASY_SHARE,
} from "./constants";
import type { Model } from "@/data/models";
import type { ModelTierPlacement } from "@/data/model-tiers";
import type {
  ModelTier,
  TaskType,
  WorkloadLine,
} from "@/lib/schemas/workload";
import type {
  CandidateOption,
  LeverBreakdown,
  LineResult,
  ReportResult,
  StreamAllocation,
} from "@/lib/schemas/report";

export type CostEngineConfig = {
  meterlineDiscount: number;
  routingEasyShare: Readonly<Record<WorkloadLine["taskType"], number>>;
  priceBookVersion: string;
  engineVersion: string;
};

export type PriceBook = readonly Model[];
export type TierBook = readonly ModelTierPlacement[];

function roundDollarsToCents(valueUsd: number): number {
  return Math.round((valueUsd + Number.EPSILON) * 100);
}

function centsToUsd(cents: number): number {
  return cents / 100;
}

function addCents(a: number, b: number): number {
  return a + b;
}

function modelRates(line: WorkloadLine, model: Model) {
  const usesLongContextRates =
    model.longContextThresholdTokens !== undefined &&
    line.avgInputTokens > model.longContextThresholdTokens;
  return {
    inputPer1M:
      usesLongContextRates && model.longContextInputPer1M !== undefined
        ? model.longContextInputPer1M
        : model.inputPer1M,
    outputPer1M:
      usesLongContextRates && model.longContextOutputPer1M !== undefined
        ? model.longContextOutputPer1M
        : model.outputPer1M,
    usesLongContextRates,
  };
}

function modelCostCents(
  line: WorkloadLine,
  model: Model,
): number {
  const rates = modelRates(line, model);
  if (rates.inputPer1M === null || rates.outputPer1M === null) return 0;
  const inputUsd =
    (line.requestsPerMonth * line.avgInputTokens * rates.inputPer1M) / 1_000_000;
  const outputUsd =
    (line.requestsPerMonth * line.avgOutputTokens * rates.outputPer1M) /
    1_000_000;
  return roundDollarsToCents(inputUsd + outputUsd);
}

function eligibleModels(
  line: WorkloadLine,
  priceBook: PriceBook,
  tiers: TierBook,
): readonly Model[] {
  const placements = new Map(
    tiers
      .filter((tier) => tier.taskType === line.taskType)
      .map((tier) => [tier.modelId, tier.tier]),
  );

  return priceBook.filter((model) => {
    if (model.inputPer1M === null || model.outputPer1M === null) return false;
    const tier = placements.get(model.id);
    if (line.qualityRequirement === "must_stay_frontier") {
      return tier === "frontier";
    }
    if (line.qualityRequirement === "good_enough") {
      return tier === "frontier" || tier === "good_enough";
    }
    return (
      tier === "frontier" ||
      tier === "good_enough" ||
      tier === "budget_ok"
    );
  });
}

/**
 * Monthly self-serve cost if the whole line ran on `model`: list price after
 * the caching and batch levers that model supports. Ranking by this, rather
 * than raw list price, keeps the recommendation consistent with the options
 * table (a model with cheap cache reads can beat a cheaper-listed one).
 */
function leveredCostCents(
  line: WorkloadLine,
  model: Model,
  priceBook: PriceBook,
  config: CostEngineConfig,
): number {
  const levers = calculateLeverBreakdown(
    line,
    [{ modelId: model.id, modelDisplayName: model.displayName, share: 1 }],
    "none",
    priceBook,
    config,
  );
  return roundDollarsToCents(levers.afterBatchUsd);
}

function lowestCostModel(
  line: WorkloadLine,
  models: readonly Model[],
  priceBook: PriceBook,
  config: CostEngineConfig,
): Model | null {
  return (
    [...models].sort(
      (a, b) =>
        leveredCostCents(line, a, priceBook, config) -
          leveredCostCents(line, b, priceBook, config) ||
        modelCostCents(line, a) - modelCostCents(line, b),
    )[0] ?? null
  );
}

function findModel(priceBook: PriceBook, modelId: string): Model | null {
  return priceBook.find((model) => model.id === modelId) ?? null;
}

function streamDisplayName(model: Model): string {
  return model.displayName;
}

function modelChangeStreams(
  line: WorkloadLine,
  priceBook: PriceBook,
  tiers: TierBook,
  config: CostEngineConfig,
): {
  streams: readonly StreamAllocation[];
  modelChangeType: "downgrade" | "routing" | "none";
  notes: readonly string[];
} {
  const current = findModel(priceBook, line.currentModelId);
  if (!current) {
    return {
      streams: [],
      modelChangeType: "none",
      notes: ["Current model is not in the verified catalog; no model change was applied."],
    };
  }

  const eligible = eligibleModels(line, priceBook, tiers);
  const cheapestEligible = lowestCostModel(line, eligible, priceBook, config);

  if (cheapestEligible) {
    const currentCost = leveredCostCents(line, current, priceBook, config);
    const cheapestCost = leveredCostCents(
      line,
      cheapestEligible,
      priceBook,
      config,
    );
    if (cheapestCost < currentCost) {
      return {
        streams: [
          {
            modelId: cheapestEligible.id,
            modelDisplayName: streamDisplayName(cheapestEligible),
            share: 1,
          },
        ],
        modelChangeType: "downgrade",
        notes: [],
      };
    }
  }

  if (line.qualityRequirement === "good_enough") {
    const budgetEligible = priceBook.filter((model) => {
      const tier = tiers.find(
        (placement) =>
          placement.modelId === model.id &&
          placement.taskType === line.taskType,
      )?.tier;
      return tier === "budget_ok";
    });
    const cheapestBudget = lowestCostModel(
      line,
      budgetEligible,
      priceBook,
      config,
    );
    if (cheapestBudget && cheapestBudget.id !== current.id) {
      const easyShare =
        config.routingEasyShare[line.taskType] ?? ROUTING_EASY_SHARE[line.taskType];
      if (easyShare > 0) {
        return {
          streams: [
            {
              modelId: cheapestBudget.id,
              modelDisplayName: streamDisplayName(cheapestBudget),
              share: easyShare,
            },
            {
              modelId: current.id,
              modelDisplayName: streamDisplayName(current),
              share: 1 - easyShare,
            },
          ],
          modelChangeType: "routing",
          notes: [],
        };
      }
    }
  }

  if (line.qualityRequirement === "must_stay_frontier") {
    return {
      streams: [
        {
          modelId: current.id,
          modelDisplayName: streamDisplayName(current),
          share: 1,
        },
      ],
      modelChangeType: "none",
      notes:
        cheapestEligible === null
          ? [
              "Locked to frontier per your quality requirement; savings come from caching, batch, and Meterline.",
            ]
          : [
              "Locked to frontier per your quality requirement; no cheaper frontier model was found.",
            ],
    };
  }

  return {
    streams: [
      {
        modelId: current.id,
        modelDisplayName: streamDisplayName(current),
        share: 1,
      },
    ],
    modelChangeType: "none",
    notes: [],
  };
}

function cacheSavingsCents(
  line: WorkloadLine,
  model: Model,
): number {
  const rates = modelRates(line, model);
  if (
    rates.usesLongContextRates ||
    model.cacheWritePer1M === null ||
    model.cacheReadPer1M === null ||
    model.cacheTtlMinutes === null ||
    model.minCacheablePrefixTokens === null ||
    line.sharedPrefixTokens < model.minCacheablePrefixTokens
  ) {
    return 0;
  }

  const minutesPerMonth = 30 * 24 * 60;
  const requestsPerTtlWindow =
    line.requestsPerMonth * (model.cacheTtlMinutes / minutesPerMonth);
  const hitRate =
    requestsPerTtlWindow > 0
      ? 1 - Math.exp(-requestsPerTtlWindow)
      : 0;

  if (rates.inputPer1M === null) return 0;
  const normalPrefixUsd =
    (line.requestsPerMonth *
      line.sharedPrefixTokens *
      rates.inputPer1M) /
    1_000_000;
  const cachedPrefixUsd =
    (line.requestsPerMonth *
      line.sharedPrefixTokens *
      ((1 - hitRate) * model.cacheWritePer1M +
        hitRate * model.cacheReadPer1M)) /
    1_000_000;

  return Math.max(
    0,
    roundDollarsToCents(normalPrefixUsd) -
      roundDollarsToCents(cachedPrefixUsd),
  );
}

function calculateBatchSavingsCents(
  line: WorkloadLine,
  model: Model,
  remainingCents: number,
): number {
  if (model.batchDiscountPct === null) return 0;
  const deferrableCents = roundDollarsToCents(
    centsToUsd(remainingCents) * line.deferrable24hShare,
  );
  return roundDollarsToCents(
    centsToUsd(deferrableCents) * (model.batchDiscountPct / 100),
  );
}

function calculateLeverBreakdown(
  line: WorkloadLine,
  streams: readonly StreamAllocation[],
  modelChangeType: "downgrade" | "routing" | "none",
  priceBook: PriceBook,
  config: CostEngineConfig,
): LeverBreakdown {
  let baselineCents = 0;
  let afterModelChangeCents = 0;

  for (const stream of streams) {
    const model = findModel(priceBook, stream.modelId);
    if (!model) continue;
    const streamBaseline = modelCostCents(
      { ...line, requestsPerMonth: Math.round(line.requestsPerMonth * stream.share) },
      model,
    );
    afterModelChangeCents = addCents(afterModelChangeCents, streamBaseline);
  }

  const current = findModel(priceBook, line.currentModelId);
  if (current) {
    baselineCents = modelCostCents(line, current);
  } else {
    baselineCents = 0;
  }

  afterModelChangeCents = roundDollarsToCents(
    centsToUsd(afterModelChangeCents),
  );

  let cachingSavingsCents = 0;
  let batchSavings = 0;

  for (const stream of streams) {
    const model = findModel(priceBook, stream.modelId);
    if (!model) continue;
    const streamLine = {
      ...line,
      requestsPerMonth: Math.round(line.requestsPerMonth * stream.share),
    };
    const streamCostCents = modelCostCents(streamLine, model);
    const potentialCacheSavingsCents = Math.min(
      streamCostCents,
      cacheSavingsCents(streamLine, model),
    );
    const potentialBatchSavingsCents = calculateBatchSavingsCents(
      streamLine,
      model,
      streamCostCents,
    );

    if (model.batchStacksWithCache === true) {
      cachingSavingsCents = addCents(
        cachingSavingsCents,
        potentialCacheSavingsCents,
      );
      const afterCacheCents = Math.max(
        0,
        streamCostCents - potentialCacheSavingsCents,
      );
      batchSavings = addCents(
        batchSavings,
        calculateBatchSavingsCents(streamLine, model, afterCacheCents),
      );
    } else if (potentialCacheSavingsCents >= potentialBatchSavingsCents) {
      cachingSavingsCents = addCents(
        cachingSavingsCents,
        potentialCacheSavingsCents,
      );
    } else {
      batchSavings = addCents(batchSavings, potentialBatchSavingsCents);
    }
  }

  cachingSavingsCents = Math.min(cachingSavingsCents, afterModelChangeCents);
  const afterCachingCents = Math.max(
    0,
    afterModelChangeCents - cachingSavingsCents,
  );
  batchSavings = Math.min(batchSavings, afterCachingCents);
  const afterBatchCents = Math.max(0, afterCachingCents - batchSavings);

  const meterlineSavingsCents = roundDollarsToCents(
    centsToUsd(afterBatchCents) * config.meterlineDiscount,
  );
  const finalMonthlyCents = Math.max(
    0,
    afterBatchCents - meterlineSavingsCents,
  );

  const totalModelStageSavingsCents = Math.max(
    0,
    baselineCents - afterModelChangeCents,
  );
  const modelChangeSavingsCents =
    modelChangeType === "downgrade" ? totalModelStageSavingsCents : 0;
  const routingSavingsCents =
    modelChangeType === "routing" ? totalModelStageSavingsCents : 0;
  const selfServeSavingsCents =
    modelChangeSavingsCents +
    routingSavingsCents +
    cachingSavingsCents +
    batchSavings;

  return {
    baselineUsd: centsToUsd(baselineCents),
    afterModelChangeUsd: centsToUsd(afterModelChangeCents),
    afterCachingUsd: centsToUsd(afterCachingCents),
    afterBatchUsd: centsToUsd(afterBatchCents),
    finalMonthlyUsd: centsToUsd(finalMonthlyCents),
    modelChangeSavingsUsd: centsToUsd(modelChangeSavingsCents),
    routingSavingsUsd: centsToUsd(routingSavingsCents),
    cachingSavingsUsd: centsToUsd(cachingSavingsCents),
    batchSavingsUsd: centsToUsd(batchSavings),
    selfServeSavingsUsd: centsToUsd(selfServeSavingsCents),
    meterlineSavingsUsd: centsToUsd(meterlineSavingsCents),
    totalSavingsUsd: centsToUsd(
      selfServeSavingsCents + meterlineSavingsCents,
    ),
  };
}

function tierFor(
  tiers: TierBook,
  modelId: string,
  taskType: TaskType,
): ModelTier | undefined {
  return tiers.find(
    (placement) =>
      placement.modelId === modelId && placement.taskType === taskType,
  )?.tier;
}

const TIER_TRADE_OFFS: Readonly<Record<ModelTier, string>> = {
  frontier: "Frontier tier for this task, so quality should match a flagship.",
  good_enough:
    "Mid tier for this task. Usually adequate, so check it against your own prompts.",
  budget_ok:
    "Budget tier for this task. Test a sample before moving production traffic.",
  not_recommended: "Not recommended for this task type.",
};

function describeTradeOff(
  line: WorkloadLine,
  model: Model,
  tier: ModelTier | undefined,
): string {
  if (model.id === line.currentModelId) {
    return "Your current model, shown for comparison.";
  }
  const base = TIER_TRADE_OFFS[tier ?? "not_recommended"];
  const lacksCachePricing =
    line.sharedPrefixTokens > 0 &&
    (model.cacheWritePer1M === null || model.cacheReadPer1M === null);
  return lacksCachePricing
    ? `${base} Cache pricing is not modeled for it, so prefix savings are not counted.`
    : base;
}

/**
 * Prices each candidate model as the sole destination for the line, so the
 * comparison shows what that model costs on its own. Candidates must not be
 * re-routed or re-downgraded, which would make every option cost the same.
 */
function lineTopOptions(
  line: WorkloadLine,
  priceBook: PriceBook,
  tiers: TierBook,
  config: CostEngineConfig,
): readonly CandidateOption[] {
  const candidateIds = new Set<string>(
    eligibleModels(line, priceBook, tiers).map((model) => model.id),
  );
  candidateIds.add(line.currentModelId);

  const ranked = [...candidateIds]
    .map((modelId) => findModel(priceBook, modelId))
    .filter((model): model is Model => model !== null)
    .map((model) => {
      const levers = calculateLeverBreakdown(
        line,
        [
          {
            modelId: model.id,
            modelDisplayName: streamDisplayName(model),
            share: 1,
          },
        ],
        "none",
        priceBook,
        config,
      );
      return {
        model,
        baselineUsd: levers.baselineUsd,
        selfServeMonthlyUsd: levers.afterBatchUsd,
        isCurrent: model.id === line.currentModelId,
      };
    })
    .sort(
      (a, b) =>
        a.selfServeMonthlyUsd - b.selfServeMonthlyUsd ||
        Number(b.isCurrent) - Number(a.isCurrent),
    );

  const chosen = ranked.slice(0, 3);
  const current = ranked.find((option) => option.isCurrent);
  if (current && !chosen.includes(current)) {
    chosen.pop();
    chosen.push(current);
  }

  return chosen.map((option) => {
    const tier = tierFor(tiers, option.model.id, line.taskType);
    return {
      modelId: option.model.id,
      displayName: option.model.displayName,
      provider: option.model.provider,
      qualityTier: tier ?? "not_recommended",
      inputPer1M: option.model.inputPer1M,
      outputPer1M: option.model.outputPer1M,
      selfServeMonthlyUsd: option.selfServeMonthlyUsd,
      savingsVsBaselineUsd: option.baselineUsd - option.selfServeMonthlyUsd,
      tradeOffNote: describeTradeOff(line, option.model, tier),
      isCurrent: option.isCurrent,
    };
  });
}

export function calculateReport(
  workload: { lines: readonly WorkloadLine[] },
  priceBook: PriceBook,
  tiers: TierBook,
  config: CostEngineConfig,
): ReportResult {
  const lineResults: LineResult[] = [];
  let baselineMonthlyCents = 0;
  let selfServeSavingsCents = 0;
  let meterlineSavingsCents = 0;

  for (const line of workload.lines) {
    const modelChange = modelChangeStreams(line, priceBook, tiers, config);
    const levers = calculateLeverBreakdown(
      line,
      modelChange.streams,
      modelChange.modelChangeType,
      priceBook,
      config,
    );

    baselineMonthlyCents = addCents(
      baselineMonthlyCents,
      roundDollarsToCents(levers.baselineUsd),
    );
    selfServeSavingsCents = addCents(
      selfServeSavingsCents,
      roundDollarsToCents(levers.selfServeSavingsUsd),
    );
    meterlineSavingsCents = addCents(
      meterlineSavingsCents,
      roundDollarsToCents(levers.meterlineSavingsUsd),
    );

    const currentModel = findModel(priceBook, line.currentModelId);
    lineResults.push({
      lineId: line.id,
      lineName: line.name,
      currentModelId: line.currentModelId,
      currentModelDisplayName: currentModel?.displayName ?? line.currentModelId,
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      modelChangeType: modelChange.modelChangeType,
      streams: [...modelChange.streams],
      levers,
      notes: [...modelChange.notes],
      topOptions: [...lineTopOptions(line, priceBook, tiers, config)],
    });
  }

  const baselineMonthlyUsd = centsToUsd(baselineMonthlyCents);
  const selfServeSavingsUsd = centsToUsd(selfServeSavingsCents);
  const meterlineSavingsUsd = centsToUsd(meterlineSavingsCents);
  const totalSavingsUsd = centsToUsd(
    selfServeSavingsCents + meterlineSavingsCents,
  );
  const finalMonthlyUsd = centsToUsd(
    Math.max(0, baselineMonthlyCents - selfServeSavingsCents - meterlineSavingsCents),
  );
  const annualSavingsUsd = roundDollarsToCents(totalSavingsUsd * 12) / 100;
  const savingsPct =
    baselineMonthlyUsd > 0
      ? Math.min(100, Math.max(0, (totalSavingsUsd / baselineMonthlyUsd) * 100))
      : 0;

  let status: "already_efficient" | "balanced" | "high_savings";
  if (selfServeSavingsUsd < MIN_SAVINGS_USD) {
    status = "already_efficient";
  } else if (totalSavingsUsd > HIGH_SAVINGS_USD) {
    status = "high_savings";
  } else {
    status = "balanced";
  }

  return {
    status,
    baselineMonthlyUsd,
    selfServeMonthlyUsd: centsToUsd(
      baselineMonthlyCents - selfServeSavingsCents,
    ),
    finalMonthlyUsd,
    selfServeSavingsUsd,
    meterlineSavingsUsd,
    totalSavingsUsd,
    annualSavingsUsd,
    savingsPct,
    lines: lineResults,
    priceBookVersion: config.priceBookVersion,
    engineVersion: config.engineVersion,
  };
}
