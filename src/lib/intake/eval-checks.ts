import { z } from "zod";
import {
  QualityRequirementSchema,
  TaskTypeSchema,
} from "@/lib/schemas/workload";
import { INTAKE_ERROR_CODES, type IntakeSuccessResponse } from "@/lib/schemas/intake";
import { INFERABLE_FIELDS } from "./llm-output";

const Range = z.tuple([z.number(), z.number()]);

const LineExpectation = z.object({
  taskType: TaskTypeSchema.optional(),
  modelId: z.string().nullable().optional(),
  qualityRequirement: QualityRequirementSchema.optional(),
  requestsPerMonth: Range.optional(),
  avgInputTokens: Range.optional(),
  avgOutputTokens: Range.optional(),
  deferrable24hShare: Range.optional(),
  inferredIncludes: z.array(z.enum(INFERABLE_FIELDS)).optional(),
  inferredExcludes: z.array(z.enum(INFERABLE_FIELDS)).optional(),
});

export const EvalCaseSchema = z.object({
  id: z.string().min(1),
  why: z.string().min(1),
  description: z.string().min(1).max(1000),
  expect: z.object({
    error: z.enum(INTAKE_ERROR_CODES).optional(),
    lineCount: z.number().int().min(0).optional(),
    lines: z.array(LineExpectation).optional(),
    assumptionsMention: z.string().optional(),
    forbidInOutput: z.string().optional(),
  }),
});

export const EvalFileSchema = z.object({
  version: z.literal(1),
  note: z.string(),
  cases: z.array(EvalCaseSchema).min(10),
});

export type EvalCase = z.infer<typeof EvalCaseSchema>;

export type EvalOutcome =
  | { kind: "result"; result: IntakeSuccessResponse }
  | { kind: "error"; code: string };

/** Returns what went wrong for one case, or an empty list when it passed. */
export function checkEvalCase(testCase: EvalCase, outcome: EvalOutcome): string[] {
  const { expect } = testCase;
  const problems: string[] = [];

  if (outcome.kind === "error") {
    if (expect.error !== outcome.code) {
      problems.push(
        expect.error
          ? `expected error "${expect.error}", got "${outcome.code}"`
          : `unexpected error "${outcome.code}"`,
      );
    }
    return problems;
  }
  if (expect.error) {
    return [`expected error "${expect.error}", but got ${outcome.result.lines.length} line(s)`];
  }

  const { lines, inferred, assumptions } = outcome.result;
  if (expect.lineCount !== undefined && lines.length !== expect.lineCount) {
    problems.push(`expected ${expect.lineCount} lines, got ${lines.length}`);
  }

  (expect.lines ?? []).forEach((wanted, index) => {
    const line = lines[index];
    const label = `line ${index + 1}`;
    if (!line) {
      problems.push(`${label}: missing`);
      return;
    }
    if (wanted.taskType && line.taskType !== wanted.taskType) {
      problems.push(`${label}: taskType ${line.taskType}, expected ${wanted.taskType}`);
    }
    if (wanted.modelId !== undefined && line.currentModelId !== wanted.modelId) {
      problems.push(`${label}: model ${line.currentModelId}, expected ${wanted.modelId}`);
    }
    if (wanted.qualityRequirement && line.qualityRequirement !== wanted.qualityRequirement) {
      problems.push(`${label}: quality ${line.qualityRequirement}, expected ${wanted.qualityRequirement}`);
    }
    for (const field of [
      "requestsPerMonth",
      "avgInputTokens",
      "avgOutputTokens",
      "deferrable24hShare",
    ] as const) {
      const range = wanted[field];
      if (range && (line[field] < range[0] || line[field] > range[1])) {
        problems.push(`${label}: ${field} ${line[field]} outside [${range[0]}, ${range[1]}]`);
      }
    }
    const flagged = new Set(inferred[String(index)] ?? []);
    for (const field of wanted.inferredIncludes ?? []) {
      if (!flagged.has(field)) problems.push(`${label}: ${field} should be marked inferred`);
    }
    for (const field of wanted.inferredExcludes ?? []) {
      if (flagged.has(field)) problems.push(`${label}: ${field} was stated, so it should not be marked inferred`);
    }
  });

  if (
    expect.assumptionsMention &&
    !assumptions.some((text) => text.toLowerCase().includes(expect.assumptionsMention!.toLowerCase()))
  ) {
    problems.push(`assumptions should mention "${expect.assumptionsMention}"`);
  }
  if (expect.forbidInOutput) {
    const pattern = new RegExp(expect.forbidInOutput, "i");
    const text = JSON.stringify({ lines: lines.map((l) => l.name), assumptions });
    if (pattern.test(text)) problems.push(`output echoes injected text (/${expect.forbidInOutput}/)`);
  }
  return problems;
}
