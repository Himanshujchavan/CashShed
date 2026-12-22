import { z } from "zod";
import {
  MAX_INPUT_TOKENS,
  MAX_OUTPUT_TOKENS,
  MAX_REQUESTS_PER_MONTH,
  MAX_WORKLOAD_LINES,
  QualityRequirementSchema,
  TaskTypeSchema,
} from "./workload";

export const MAX_INTAKE_CHARS = 1000;

export const IntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Please enter a workload description")
    .max(
      MAX_INTAKE_CHARS,
      `Description must be ${MAX_INTAKE_CHARS} characters or fewer`,
    ),
});

export type IntakeRequest = z.infer<typeof IntakeRequestSchema>;

export const IntakeDraftLineSchema = z.object({
  name: z.string().trim().min(1).max(80),
  taskType: TaskTypeSchema,
  currentModelId: z.string().min(1).max(100).nullable(),
  requestsPerMonth: z.number().int().min(1).max(MAX_REQUESTS_PER_MONTH),
  avgInputTokens: z.number().int().min(1).max(MAX_INPUT_TOKENS),
  avgOutputTokens: z.number().int().min(0).max(MAX_OUTPUT_TOKENS),
  sharedPrefixTokens: z.number().int().min(0).max(MAX_INPUT_TOKENS).default(0),
  deferrable24hShare: z.number().min(0).max(1).default(0),
  qualityRequirement: QualityRequirementSchema,
});

export type IntakeDraftLine = z.infer<typeof IntakeDraftLineSchema>;

/**
 * `inferred` is keyed by the index of the line in `lines` (as a string) and
 * lists the draft field names the model estimated instead of reading.
 */
export const IntakeSuccessResponseSchema = z.object({
  lines: z.array(IntakeDraftLineSchema).min(1).max(MAX_WORKLOAD_LINES),
  inferred: z.record(z.string(), z.array(z.string())),
  assumptions: z.array(z.string()),
  warnings: z.array(z.string()),
});

export type IntakeSuccessResponse = z.infer<typeof IntakeSuccessResponseSchema>;

export const INTAKE_ERROR_CODES = [
  "disabled",
  "bad_request",
  "too_long",
  "rate_limited",
  "budget_exhausted",
  "timeout",
  "invalid_output",
  "no_workload",
  "upstream_error",
] as const;

export const IntakeErrorCodeSchema = z.enum(INTAKE_ERROR_CODES);
export type IntakeErrorCode = z.infer<typeof IntakeErrorCodeSchema>;

export const IntakeFallbackResponseSchema = z.object({
  fallback: z.literal("manual"),
  code: IntakeErrorCodeSchema,
  reason: z.string(),
});

export type IntakeFallbackResponse = z.infer<
  typeof IntakeFallbackResponseSchema
>;
