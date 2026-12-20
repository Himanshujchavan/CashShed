import { z } from "zod";

export const TASK_TYPES = [
  "classification",
  "extraction",
  "summarization",
  "rag",
  "chat",
  "coding",
  "agentic",
] as const;

export const TaskTypeSchema = z.enum(TASK_TYPES);
export type TaskType = z.infer<typeof TaskTypeSchema>;

export const QUALITY_REQUIREMENTS = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
] as const;

export const QualityRequirementSchema = z.enum(QUALITY_REQUIREMENTS);
export type QualityRequirement = z.infer<typeof QualityRequirementSchema>;

export const MODEL_TIERS = [
  "frontier",
  "good_enough",
  "budget_ok",
  "not_recommended",
] as const;

export const ModelTierSchema = z.enum(MODEL_TIERS);
export type ModelTier = z.infer<typeof ModelTierSchema>;

export const SIZE_TIERS = ["flagship", "mid", "small"] as const;
export const SizeTierSchema = z.enum(SIZE_TIERS);
export type SizeTier = z.infer<typeof SizeTierSchema>;

export const MAX_WORKLOAD_LINES = 10;
export const MAX_REQUESTS_PER_MONTH = 1_000_000_000;
export const MAX_INPUT_TOKENS = 1_000_000;
export const MAX_OUTPUT_TOKENS = 200_000;

const workloadLineFields = {
    id: z.string().min(1).max(64),
    name: z.string().trim().min(1, "Workload name is required").max(80),
    taskType: TaskTypeSchema,
    currentModelId: z.string().min(1, "Model is required").max(100),
    requestsPerMonth: z
      .number()
      .int()
      .min(1, "Must be at least 1 request/month")
      .max(MAX_REQUESTS_PER_MONTH),
    avgInputTokens: z
      .number()
      .int()
      .min(1, "Must be at least 1 input token")
      .max(MAX_INPUT_TOKENS),
    avgOutputTokens: z
      .number()
      .int()
      .min(0, "Cannot be negative")
      .max(MAX_OUTPUT_TOKENS),
    sharedPrefixTokens: z
      .number()
      .int()
      .min(0, "Cannot be negative")
      .max(MAX_INPUT_TOKENS)
      .default(0),
    deferrable24hShare: z
      .number()
      .min(0, "Must be between 0 and 1")
      .max(1, "Must be between 0 and 1")
      .default(0),
    qualityRequirement: QualityRequirementSchema,
  };

function validateSharedPrefix(
  line: { sharedPrefixTokens: number; avgInputTokens: number },
  ctx: z.RefinementCtx,
) {
  if (line.sharedPrefixTokens > line.avgInputTokens) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["sharedPrefixTokens"],
      message: "Shared prefix tokens cannot exceed average input tokens",
    });
  }
}

export const WorkloadLineSchema = z
  .object(workloadLineFields)
  .superRefine(validateSharedPrefix);

export type WorkloadLine = z.infer<typeof WorkloadLineSchema>;

const draftWorkloadLineFields = {
  ...workloadLineFields,
  name: z.string().trim().max(80),
  currentModelId: z.string().max(100),
  currentProvider: z.string().max(80).default(""),
  requestsPerMonth: z.number().int().min(0).max(MAX_REQUESTS_PER_MONTH),
  avgInputTokens: z.number().int().min(0).max(MAX_INPUT_TOKENS),
};

export const WorkloadDraftLineSchema = z
  .object(draftWorkloadLineFields)
  .superRefine(validateSharedPrefix);

export type WorkloadDraftLine = z.infer<typeof WorkloadDraftLineSchema>;

export const WorkloadDraftSchema = z.object({
  lines: z.array(WorkloadDraftLineSchema).max(MAX_WORKLOAD_LINES),
});

export type WorkloadDraft = z.infer<typeof WorkloadDraftSchema>;

export const WorkloadInputSchema = z.object({
  lines: z
    .array(WorkloadLineSchema)
    .min(1, "At least one workload line is required")
    .max(MAX_WORKLOAD_LINES, `Maximum ${MAX_WORKLOAD_LINES} workload lines`),
});

export type WorkloadInput = z.infer<typeof WorkloadInputSchema>;
