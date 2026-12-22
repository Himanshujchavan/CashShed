import { z } from "zod";
import {
  QualityRequirementSchema,
  TaskTypeSchema,
} from "@/lib/schemas/workload";

/** Draft field names the model may flag as estimated rather than stated. */
export const INFERABLE_FIELDS = [
  "name",
  "taskType",
  "currentModelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "sharedPrefixTokens",
  "deferrable24hShare",
  "qualityRequirement",
] as const;

export type InferableField = (typeof INFERABLE_FIELDS)[number];

/**
 * The model is asked only for facts it can read or estimate. Bounds, rounding
 * and model-ID lookup happen in code afterwards, so the JSON schema sent to
 * the provider stays simple and a surprising value never reaches the engine.
 */
const nonNegative = z
  .number()
  .refine((value) => value >= 0, "must not be negative");

export const LlmWorkloadSchema = z.object({
  name: z.string(),
  task_type: TaskTypeSchema,
  model_name: z.string().nullable(),
  requests_per_month: nonNegative,
  avg_input_tokens: nonNegative,
  avg_output_tokens: nonNegative,
  shared_prefix_tokens: nonNegative,
  deferrable_percent: nonNegative,
  quality_requirement: QualityRequirementSchema,
  inferred_fields: z.array(z.enum(INFERABLE_FIELDS)),
});

export const LlmIntakeOutputSchema = z.object({
  workloads: z.array(LlmWorkloadSchema),
  assumptions: z.array(z.string()),
});

export type LlmIntakeOutput = z.infer<typeof LlmIntakeOutputSchema>;

/** JSON Schema for the provider's structured-output mode. */
export function llmOutputJsonSchema(): Record<string, unknown> {
  const schema = z.toJSONSchema(LlmIntakeOutputSchema) as Record<string, unknown>;
  // Providers' strict mode rejects the "$schema" keyword.
  delete schema.$schema;
  return schema;
}
