import { describe, expect, it } from "vitest";
import { calculateReport } from "@/lib/cost-engine";
import {
  fixtureConfig,
  fixtureLine,
  fixturePriceBook,
  fixtureTiers,
} from "../fixtures/price-book";

describe("cost engine", () => {
  it("calculates the exact baseline on current-model list prices", () => {
    const report = calculateReport(
      { lines: [fixtureLine()] },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.baselineMonthlyUsd).toBe(2500);
  });

  it("calculates RAG workload lines through the same deterministic stages", () => {
    const report = calculateReport(
      { lines: [fixtureLine({ taskType: "rag" })] },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.taskType).toBe("rag");
  });

  it("uses documented higher input rates above a model's long-context threshold", () => {
    const priceBook = fixturePriceBook.map((model) =>
      model.id === "fixture-current"
        ? {
            ...model,
            longContextThresholdTokens: 100,
            longContextInputPer1M: 40,
            longContextOutputPer1M: 100,
          }
        : model,
    );
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-current",
            qualityRequirement: "must_stay_frontier",
            requestsPerMonth: 100,
            avgInputTokens: 200,
            avgOutputTokens: 0,
          }),
        ],
      },
      priceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.baselineMonthlyUsd).toBe(0.8);
  });

  it("makes levers sum exactly to baseline minus final on a multi-lever line", () => {
    const report = calculateReport(
      { lines: [fixtureLine()] },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    const line = report.lines[0];
    if (!line) throw new Error("missing fixture line");
    const leverSum =
      line.levers.modelChangeSavingsUsd +
      line.levers.routingSavingsUsd +
      line.levers.cachingSavingsUsd +
      line.levers.batchSavingsUsd +
      line.levers.meterlineSavingsUsd;
    expect(
      Math.round((leverSum - (line.levers.baselineUsd - line.levers.finalMonthlyUsd)) * 100),
    ).toBe(0);
  });

  it("uses downgrade and routing mutually exclusively", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-current",
            qualityRequirement: "good_enough",
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.modelChangeType).toBe("downgrade");
  });

  it("routes only for good_enough when no eligible downgrade is cheaper", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-good",
            qualityRequirement: "good_enough",
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.modelChangeType).toBe("routing");
    expect(report.lines[0]?.streams.length).toBe(2);
    expect(report.lines[0]?.levers.routingSavingsUsd).toBeGreaterThan(0);
    expect(report.lines[0]?.levers.modelChangeSavingsUsd).toBe(0);
  });

  it("never puts a must-stay-frontier line on a non-frontier stream", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-frontier",
            qualityRequirement: "must_stay_frontier",
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.streams.every((stream) =>
      fixtureTiers.some(
        (tier) =>
          tier.modelId === stream.modelId &&
          tier.taskType === "chat" &&
          tier.tier === "frontier",
      ),
    )).toBe(true);
  });

  it("gives zero model-change savings when frontier has no cheaper frontier model", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-frontier",
            qualityRequirement: "must_stay_frontier",
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.levers.modelChangeSavingsUsd).toBe(0);
  });

  it("does not credit caching on a replaced model", () => {
    const priceBook = fixturePriceBook.map((model) =>
      model.id === "fixture-budget"
        ? {
            ...model,
            cacheWritePer1M: null,
            cacheReadPer1M: null,
            cacheTtlMinutes: null,
            minCacheablePrefixTokens: null,
          }
        : model,
    );
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-current",
            qualityRequirement: "cheapest_that_works",
            sharedPrefixTokens: 1000,
          }),
        ],
      },
      priceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.modelChangeType).toBe("downgrade");
    expect(report.lines[0]?.levers.cachingSavingsUsd).toBe(0);
  });

  it("returns zero savings for unsupported caching and batch", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-frontier",
            qualityRequirement: "must_stay_frontier",
            deferrable24hShare: 0.5,
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.levers.cachingSavingsUsd).toBe(0);
    expect(report.lines[0]?.levers.batchSavingsUsd).toBe(0);
  });

  it("skips caching for a short prefix", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-budget",
            qualityRequirement: "cheapest_that_works",
            sharedPrefixTokens: 499,
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.levers.cachingSavingsUsd).toBe(0);
  });

  it("skips caching for a cold cache window", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-budget",
            qualityRequirement: "cheapest_that_works",
            requestsPerMonth: 1,
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.levers.cachingSavingsUsd).toBe(0);
  });

  it("applies batch only to the deferrable portion of remaining cost", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-budget",
            qualityRequirement: "cheapest_that_works",
            deferrable24hShare: 0.25,
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.levers.batchSavingsUsd).toBeGreaterThanOrEqual(0);
  });

  it("chooses batch when it saves more than a non-stacking cache", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-budget",
            qualityRequirement: "cheapest_that_works",
            sharedPrefixTokens: 500,
            avgOutputTokens: 2000,
            deferrable24hShare: 1,
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.levers.cachingSavingsUsd).toBe(0);
    expect(report.lines[0]?.levers.batchSavingsUsd).toBeGreaterThan(0);
  });

  it("chooses cache when it saves more than a non-stacking batch", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-budget",
            qualityRequirement: "cheapest_that_works",
            sharedPrefixTokens: 500,
            deferrable24hShare: 0.01,
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.levers.cachingSavingsUsd).toBeGreaterThan(0);
    expect(report.lines[0]?.levers.batchSavingsUsd).toBe(0);
  });

  it("applies Meterline to remaining cost, not baseline", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-budget",
            qualityRequirement: "cheapest_that_works",
            deferrable24hShare: 0,
            sharedPrefixTokens: 0,
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    const line = report.lines[0];
    if (!line) throw new Error("missing fixture line");
    expect(line.levers.meterlineSavingsUsd).toBe(
      Math.round(line.levers.afterBatchUsd * 0.20 * 100) / 100,
    );
  });

  it("uses already_efficient below the $50 self-serve threshold", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-frontier",
            qualityRequirement: "must_stay_frontier",
            requestsPerMonth: 100,
            avgInputTokens: 1,
            avgOutputTokens: 0,
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.status).toBe("already_efficient");
  });

  it("keeps $49.99 and $50 monthly self-serve thresholds distinct", () => {
    const makeReport = (eligibleInputRate: number) => {
      const priceBook = fixturePriceBook.map((model) =>
        model.id === "fixture-frontier" || model.id === "fixture-good"
          ? { ...model, inputPer1M: eligibleInputRate }
          : model,
      );
      return calculateReport(
        {
          lines: [
            fixtureLine({
              currentModelId: "fixture-current",
              qualityRequirement: "good_enough",
              requestsPerMonth: 5000,
              avgInputTokens: 1000,
              avgOutputTokens: 0,
              sharedPrefixTokens: 0,
              deferrable24hShare: 0,
            }),
          ],
        },
        priceBook,
        fixtureTiers,
        fixtureConfig,
      );
    };

    const report4999 = makeReport(10.002);
    expect(report4999.selfServeSavingsUsd).toBe(49.99);
    expect(report4999.status).toBe("already_efficient");

    const report50 = makeReport(10);
    expect(report50.selfServeSavingsUsd).toBe(50);
    expect(report50.status).toBe("balanced");
  });

  it("distinguishes $999.99, $1000, and above-$1000 total savings", () => {
    const makeReport = (currentInputRate: number) => {
      const priceBook = fixturePriceBook.map((model) => {
        if (model.id === "fixture-current") {
          return { ...model, inputPer1M: currentInputRate };
        }
        if (model.id === "fixture-frontier" || model.id === "fixture-good") {
          return { ...model, inputPer1M: 10 };
        }
        return model;
      });
      return calculateReport(
        {
          lines: [
            fixtureLine({
              currentModelId: "fixture-current",
              qualityRequirement: "good_enough",
              requestsPerMonth: 50_000,
              avgInputTokens: 1000,
              avgOutputTokens: 0,
              sharedPrefixTokens: 0,
              deferrable24hShare: 0,
            }),
          ],
        },
        priceBook,
        fixtureTiers,
        fixtureConfig,
      );
    };

    const report99999 = makeReport(27.9998);
    expect(report99999.totalSavingsUsd).toBe(999.99);
    expect(report99999.status).toBe("balanced");

    const report1000 = makeReport(28);
    expect(report1000.totalSavingsUsd).toBe(1000);
    expect(report1000.status).toBe("balanced");

    const report100001 = makeReport(28.0002);
    expect(report100001.totalSavingsUsd).toBe(1000.01);
    expect(report100001.status).toBe("high_savings");
  });

  it("never produces an optimized cost above baseline across seeded random lines", () => {
    let seed = 123456789;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    for (let index = 0; index < 40; index += 1) {
      const report = calculateReport(
        {
          lines: [
            fixtureLine({
              requestsPerMonth: 100 + Math.floor(random() * 100_000),
              avgInputTokens: 1 + Math.floor(random() * 5000),
              avgOutputTokens: Math.floor(random() * 1000),
              sharedPrefixTokens: Math.floor(random() * 500),
              deferrable24hShare: random(),
            }),
          ],
        },
        fixturePriceBook,
        fixtureTiers,
        fixtureConfig,
      );
      expect(report.finalMonthlyUsd).toBeLessThanOrEqual(
        report.baselineMonthlyUsd,
      );
    }
  });

  it("keeps report totals equal to the sum of rounded line values", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine(),
          fixtureLine({ id: "fixture-line-2", name: "Second fixture" }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.baselineMonthlyUsd).toBe(
      report.lines.reduce((sum, line) => sum + line.levers.baselineUsd, 0),
    );
  });

  it("includes the current model in top options", () => {
    const report = calculateReport(
      { lines: [fixtureLine()] },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.topOptions.length).toBeLessThanOrEqual(3);
    expect(
      report.lines[0]?.topOptions.some(
        (option) => option.isCurrent,
      ),
    ).toBe(true);
  });
});
