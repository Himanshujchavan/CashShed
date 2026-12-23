import type { Model, ModelSizeTier } from "@/data/models";

export const REQUIRED_PROVIDERS = [
  "OpenAI",
  "Anthropic",
  "Google Gemini",
  "Mistral",
  "DeepSeek",
] as const;

/** Hosts that can satisfy the brief's open-weight requirement. */
export const OPEN_WEIGHT_PROVIDERS: readonly string[] = [
  "Groq",
  "Together AI",
  "Fireworks",
  "DeepInfra",
];

const SIZE_TIERS: readonly ModelSizeTier[] = ["flagship", "mid", "small"];

type CoverageEntry = Pick<Model, "provider" | "sizeTier">;

/**
 * Lists unmet provider requirements. `models` must already be filtered to
 * verified, priced models. A documented gap excuses a single size, but never
 * the absence of any open-weight model.
 */
export function findCoverageErrors(
  models: readonly CoverageEntry[],
  gaps: readonly CoverageEntry[],
): string[] {
  const errors: string[] = [];
  const openWeight = models.filter((model) =>
    OPEN_WEIGHT_PROVIDERS.includes(model.provider),
  );
  if (openWeight.length === 0) {
    errors.push("no verified open-weight model");
  }

  const providers = new Set<string>([
    ...REQUIRED_PROVIDERS,
    ...openWeight.map((model) => model.provider),
  ]);

  for (const provider of providers) {
    for (const sizeTier of SIZE_TIERS) {
      const matches = (entry: CoverageEntry) =>
        entry.provider === provider && entry.sizeTier === sizeTier;
      if (!models.some(matches) && !gaps.some(matches)) {
        errors.push(`${provider}: no verified ${sizeTier} model or documented gap`);
      }
    }
  }
  return errors;
}
