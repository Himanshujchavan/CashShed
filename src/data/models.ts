import { z } from "zod";

export const ModelSizeTierSchema = z.enum(["flagship", "mid", "small"]);
export type ModelSizeTier = z.infer<typeof ModelSizeTierSchema>;

export const ModelVerificationSchema = z.enum(["verified", "todo"]);
export type ModelVerification = z.infer<typeof ModelVerificationSchema>;

export const ModelSchema = z.object({
  id: z.string().min(1),
  provider: z.string().min(1),
  displayName: z.string().min(1),
  sizeTier: ModelSizeTierSchema,
  inputPer1M: z.number().nonnegative().nullable(),
  outputPer1M: z.number().nonnegative().nullable(),
  cacheWritePer1M: z.number().nonnegative().nullable(),
  cacheReadPer1M: z.number().nonnegative().nullable(),
  cacheTtlMinutes: z.number().positive().nullable(),
  minCacheablePrefixTokens: z.number().int().nonnegative().nullable(),
  batchDiscountPct: z.number().min(0).max(100).nullable(),
  batchStacksWithCache: z.boolean().nullable(),
  isReasoningModel: z.boolean(),
  sourceUrl: z.string(),
  checkedDate: z.string(),
  verification: ModelVerificationSchema,
});

export type Model = z.infer<typeof ModelSchema>;

const providers = [
  "OpenAI",
  "Anthropic",
  "Google Gemini",
  "Mistral",
  "DeepSeek",
  "Hosted open-weight",
] as const;

const sizes: readonly ModelSizeTier[] = ["flagship", "mid", "small"];

export const MODEL_CATALOG: readonly Model[] = providers.flatMap((provider) =>
  sizes.map((sizeTier) => ({
    id: `${provider.toLowerCase().replaceAll(" ", "-")}-${sizeTier}-todo`,
    provider,
    displayName: `${provider} ${sizeTier} (todo)`,
    sizeTier,
    inputPer1M: null,
    outputPer1M: null,
    cacheWritePer1M: null,
    cacheReadPer1M: null,
    cacheTtlMinutes: null,
    minCacheablePrefixTokens: null,
    batchDiscountPct: null,
    batchStacksWithCache: null,
    isReasoningModel: false,
    sourceUrl: "todo",
    checkedDate: "todo",
    verification: "todo",
  })),
);

export function getProductionModels(models: readonly Model[] = MODEL_CATALOG): readonly Model[] {
  return models.filter(
    (model) =>
      model.verification === "verified" &&
      model.inputPer1M !== null &&
      model.outputPer1M !== null &&
      model.checkedDate !== "todo" &&
      model.sourceUrl !== "todo",
  );
}
