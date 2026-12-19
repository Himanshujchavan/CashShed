import {
  HIGH_SAVINGS_USD,
  MIN_SAVINGS_USD,
  ROUTING_EASY_SHARE,
} from "./constants";
import type { Model } from "@/data/models";
import type { ModelTierPlacement } from "@/data/model-tiers";
import type { WorkloadLine } from "@/lib/schemas/workload";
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

function lowestCostModel(
  line: WorkloadLine,
  models: readonly Model[],
): Model | null {
  return (
    [...models].sort((a, b) => {
      return modelCostCents(line, a) - modelCostCents(line, b);
    })[0] ?? null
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
  const cheapestEligible = lowestCostModel(line, eligible);

  if (cheapestEligible) {
    const currentCost = modelCostCents(line, current);
    const cheapestCost = modelCostCents(line, cheapestEligible);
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
    const cheapestBudget = lowestCostModel(line, budgetEligible);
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

function lineTopOptions(
  line: WorkloadLine,
  priceBook: PriceBook,
  tiers: TierBook,
  config: CostEngineConfig,
): readonly CandidateOption[] {
  const eligible = eligibleModels(line, priceBook, tiers);
  const candidateIds = new Set<string>(eligible.map((model) => model.id));
  candidateIds.add(line.currentModelId);
  const candidates = [...candidateIds]
    .map((modelId) => findModel(priceBook, modelId))
    .filter((model): model is Model => model !== null);

  const ranked = candidates
    .map((model) => {
      const candidateLine = { ...line, currentModelId: model.id };
      const modelChange = modelChangeStreams(
        candidateLine,
        priceBook,
        tiers,
        config,
      );
      if (modelChange.streams.length === 0) return null;
      const levers = calculateLeverBreakdown(
        candidateLine,
        modelChange.streams,
        modelChange.modelChangeType,
        priceBook,
        config,
      );
      return {
        model,
        monthly: levers.selfServeSavingsUsd >= 0
          ? levers.finalMonthlyUsd
          : levers.baselineUsd,
        selfServeMonthlyUsd:
          levers.baselineUsd -
          levers.modelChangeSavingsUsd -
          levers.routingSavingsUsd -
          levers.cachingSavingsUsd -
          levers.batchSavingsUsd,
        levers,
      };
    })
    .filter(
      (
        option,
      ): option is {
        model: Model;
        monthly: number;
        selfServeMonthlyUsd: number;
        levers: LeverBreakdown;
      } => option !== null,
    )
    .sort((a, b) => a.selfServeMonthlyUsd - b.selfServeMonthlyUsd);

  const chosen: typeof ranked = [];
  for (const option of ranked) {
    if (chosen.length < 3) chosen.push(option);
  }

  if (!chosen.some((option) => option.model.id === line.currentModelId)) {
    const current = ranked.find(
      (option) => option.model.id === line.currentModelId,
    );
    if (current) {
      chosen.pop();
      chosen.push(current);
    }
  }

  return chosen.map((option) => {
    const baseline = option.levers.baselineUsd;
    return {
      modelId: option.model.id,
      displayName: option.model.displayName,
      provider: option.model.provider,
      selfServeMonthlyUsd: option.selfServeMonthlyUsd,
      savingsVsBaselineUsd: baseline - option.selfServeMonthlyUsd,
      tradeOffNote:
        option.model.id === line.currentModelId
          ? "Reference: keep the current model; it is included for comparison."
          : "Quality-capable candidate based on the task's tier placement; confirm behavior before switching.",
      isCurrent: option.model.id === line.currentModelId,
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

    lineResults.push({
      lineId: line.id,
      lineName: line.name,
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
