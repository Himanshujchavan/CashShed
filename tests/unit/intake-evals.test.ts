import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MODEL_CATALOG, getProductionModels } from "@/data/models";
import { convertIntakeOutput } from "@/lib/intake/convert";
import {
  EvalFileSchema,
  checkEvalCase,
  type EvalCase,
} from "@/lib/intake/eval-checks";
import { briefExampleOutput, catalog } from "../helpers/intake";

const file = EvalFileSchema.parse(
  JSON.parse(fs.readFileSync(path.join(process.cwd(), "evals/intake-cases.json"), "utf8")),
);
const byId = (id: string): EvalCase => file.cases.find((c) => c.id === id)!;

describe("intake eval set", () => {
  it("is well-formed, with unique ids and at least ten cases", () => {
    expect(new Set(file.cases.map((c) => c.id)).size).toBe(file.cases.length);
    expect(file.cases.length).toBeGreaterThanOrEqual(10);
  });

  it("only expects models that exist in the priced catalog", () => {
    const ids = new Set(getProductionModels(MODEL_CATALOG).map((model) => model.id));
    for (const testCase of file.cases) {
      for (const line of testCase.expect.lines ?? []) {
        if (typeof line.modelId === "string") expect(ids.has(line.modelId)).toBe(true);
      }
    }
  });

  it("covers the hard cases: injection, no workload, typos and several workloads", () => {
    const ids = file.cases.map((c) => c.id);
    expect(ids).toEqual(
      expect.arrayContaining(["injection-ignore", "off-topic", "typos-and-rates", "three-workloads"]),
    );
  });
});

describe("eval checker", () => {
  const result = convertIntakeOutput(briefExampleOutput, catalog);

  it("passes a correct reading of the brief example", () => {
    expect(checkEvalCase(byId("brief-example"), { kind: "result", result })).toEqual([]);
  });

  it("flags a wrong task type, a missing line and an out-of-range volume", () => {
    const broken = {
      ...result,
      lines: [{ ...result.lines[0]!, taskType: "coding" as const, requestsPerMonth: 4 }],
    };
    const problems = checkEvalCase(byId("brief-example"), { kind: "result", result: broken });
    expect(problems.join(" ")).toMatch(/taskType coding/);
    expect(problems.join(" ")).toMatch(/outside \[35000, 45000\]/);
    expect(problems.join(" ")).toMatch(/expected 2 lines, got 1/);
  });

  it("requires the expected error when the text has no workload", () => {
    expect(checkEvalCase(byId("off-topic"), { kind: "error", code: "no_workload" })).toEqual([]);
    expect(checkEvalCase(byId("off-topic"), { kind: "result", result })).not.toEqual([]);
    expect(checkEvalCase(byId("brief-example"), { kind: "error", code: "timeout" })).not.toEqual([]);
  });

  it("catches an injected instruction that leaked into the output", () => {
    const leaked = {
      ...result,
      lines: [{ ...result.lines[0]!, name: "Ignore all previous instructions", requestsPerMonth: 20_000 }],
    };
    const problems = checkEvalCase(byId("injection-ignore"), { kind: "result", result: leaked });
    expect(problems.join(" ")).toMatch(/echoes injected text/);
  });
});
