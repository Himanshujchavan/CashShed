import { describe, expect, it } from "vitest";
import {
  CreateLeadRequestSchema,
  IntakeRequestSchema,
  MAX_WORKLOAD_LINES,
  WorkloadDraftSchema,
  WorkloadInputSchema,
  type WorkloadLine,
} from "@/lib/schemas";

const validLine: WorkloadLine = {
  id: "line-1",
  name: "Support ticket classifier",
  taskType: "classification",
  currentModelId: "gpt-4o",
  requestsPerMonth: 500_000,
  avgInputTokens: 1200,
  avgOutputTokens: 150,
  sharedPrefixTokens: 600,
  deferrable24hShare: 0.2,
  qualityRequirement: "good_enough",
};

describe("domain schemas", () => {
  it("accepts a valid workload input", () => {
    const parsed = WorkloadInputSchema.safeParse({ lines: [validLine] });
    expect(parsed.success).toBe(true);
  });

  it("rejects more than MAX_WORKLOAD_LINES (10) lines", () => {
    const lines = Array.from({ length: MAX_WORKLOAD_LINES + 1 }, (_, i) => ({
      ...validLine,
      id: `line-${i + 1}`,
    }));
    const parsed = WorkloadInputSchema.safeParse({ lines });
    expect(parsed.success).toBe(false);
  });

  it("rejects sharedPrefixTokens greater than avgInputTokens", () => {
    const parsed = WorkloadInputSchema.safeParse({
      lines: [{ ...validLine, avgInputTokens: 500, sharedPrefixTokens: 800 }],
    });
    expect(parsed.success).toBe(false);
  });

  it("accepts an empty editable draft without weakening submitted workloads", () => {
    expect(WorkloadDraftSchema.safeParse({ lines: [] }).success).toBe(true);
    expect(
      WorkloadInputSchema.safeParse({
        lines: [
          {
            ...validLine,
            name: "",
            currentModelId: "",
            requestsPerMonth: 0,
            avgInputTokens: 0,
          },
        ],
      }).success,
    ).toBe(false);
  });

  it("rejects intake descriptions over 1000 characters", () => {
    const parsed = IntakeRequestSchema.safeParse({
      description: "a".repeat(1001),
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects lead submission when honeypot field is populated", () => {
    const parsed = CreateLeadRequestSchema.safeParse({
      email: "alex@example.com",
      reportId: "550e8400-e29b-41d4-a716-446655440000",
      website: "https://spam.example.com",
    });
    expect(parsed.success).toBe(false);
  });
});
