import { describe, expect, it } from "vitest";
import { calculateReport } from "@/lib/cost-engine";
import {
  buildLadderRows,
  describeLineChange,
  summarizeLevers,
} from "@/lib/report/explain";
import {
  fixtureConfig,
  fixtureLine,
  fixturePriceBook,
  fixtureTiers,
} from "../fixtures/price-book";

function report(lines = [fixtureLine()]) {
  return calculateReport(
    { lines },
    fixturePriceBook,
    fixtureTiers,
    fixtureConfig,
  );
}

describe("report explanations", () => {
  it("names the target model when a line is downgraded", () => {
    const [line] = report().lines;
    expect(line?.modelChangeType).toBe("downgrade");
    expect(describeLineChange(line!)).toContain(
      line!.streams[0]!.modelDisplayName,
    );
  });

  it("describes the routing split with a percentage", () => {
    const [line] = report([
      fixtureLine({
        currentModelId: "fixture-good",
        taskType: "classification",
        qualityRequirement: "good_enough",
      }),
    ]).lines;
    expect(line?.modelChangeType).toBe("routing");
    expect(describeLineChange(line!)).toMatch(/Send 50% of easier/);
  });

  it("is honest when no lever applies", () => {
    const [line] = report([
      fixtureLine({
        currentModelId: "fixture-frontier",
        qualityRequirement: "must_stay_frontier",
        sharedPrefixTokens: 0,
        deferrable24hShare: 0,
      }),
    ]).lines;
    expect(line?.modelChangeType).toBe("none");
    expect(describeLineChange(line!).length).toBeGreaterThan(0);
    expect(describeLineChange(line!)).not.toMatch(/save/);
  });
});

describe("lever summary and chart rows", () => {
  it("sums levers across lines to exactly the report's total savings", () => {
    const multi = report([
      fixtureLine({ id: "a" }),
      fixtureLine({ id: "b", taskType: "classification" }),
    ]);
    const total = summarizeLevers(multi).reduce(
      (sum, lever) => sum + Math.round(lever.savingsUsd * 100),
      0,
    );
    expect(total).toBe(Math.round(multi.totalSavingsUsd * 100));
  });

  it("stacks bars end to end and finishes at the optimised spend", () => {
    const result = report();
    const rows = buildLadderRows(
      summarizeLevers(result),
      result.baselineMonthlyUsd,
    );
    const last = rows[rows.length - 1];
    expect(last?.leftPct).toBeCloseTo(
      (result.finalMonthlyUsd / result.baselineMonthlyUsd) * 100,
      1,
    );
    for (let i = 1; i < rows.length; i += 1) {
      const previous = rows[i - 1]!;
      const current = rows[i]!;
      expect(current.leftPct + current.widthPct).toBeCloseTo(
        previous.leftPct,
        5,
      );
    }
  });

  it("returns no rows when there is no spend to chart", () => {
    expect(buildLadderRows([], 0)).toEqual([]);
  });
});
