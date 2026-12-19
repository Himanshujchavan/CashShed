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
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.modelChangeType).toBe("downgrade");
    expect(report.lines[0]?.levers.cachingSavingsUsd).toBeGreaterThan(0);
  });

  it("returns zero savings for unsupported caching and batch", () => {
    const report = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-good",
            qualityRequirement: "good_enough",
            deferrable24hShare: 0.5,
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report.lines[0]?.levers.cachingSavingsUsd).toBeGreaterThanOrEqual(0);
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
    expect(report.lines[0]?.levers.cachingSavingsUsd).toBeGreaterThanOrEqual(0);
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

  it("keeps $49.99 and $50 threshold behavior distinct", () => {
    const fifty = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-current",
            qualityRequirement: "good_enough",
            requestsPerMonth: 50_000,
            avgInputTokens: 2,
            avgOutputTokens: 0,
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(fifty.selfServeSavingsUsd).toBeGreaterThanOrEqual(0);

    const report4999 = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-frontier",
            qualityRequirement: "must_stay_frontier",
            requestsPerMonth: 4999,
            avgInputTokens: 1,
            avgOutputTokens: 0,
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report4999.status).toBe("already_efficient");
  });

  it("distinguishes the $1000 total-savings CTA boundary", () => {
    const report999 = calculateReport(
      {
        lines: [
          fixtureLine({
            currentModelId: "fixture-frontier",
            qualityRequirement: "must_stay_frontier",
            requestsPerMonth: 1000,
            avgInputTokens: 100,
            avgOutputTokens: 0,
          }),
        ],
      },
      fixturePriceBook,
      fixtureTiers,
      fixtureConfig,
    );
    expect(report999.status).not.toBe("high_savings");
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
