import type { Model } from "@/data/models";

export type ModelMatch =
  | { kind: "exact"; modelId: string }
  | { kind: "alias"; modelId: string }
  | { kind: "none"; modelId: null };

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Looser names people actually type, in priority order. Legacy names map to
 * the closest current model in the same family, which is a judgment call, so
 * a match here is always reported as inferred and the person confirms it.
 * A bare provider name ("Claude", "Gemini") is ambiguous and matches nothing.
 */
const ALIAS_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/gpt.*luna|^luna$|gpt.*(mini|nano)/, "gpt-6-luna"],
  [/gpt.*terra|^terra$/, "gpt-6.1-terra"],
  [/gpt.*sol|^sol$|gpt\d/, "gpt-6.2-sol"],
  [/opus/, "claude-opus-5-5"],
  [/sonnet/, "claude-sonnet-5-5"],
  [/haiku/, "claude-haiku-5-5"],
  [/gemini.*(lite)/, "gemini-3.1-flash-lite"],
  [/gemini.*flash/, "gemini-3.8-flash"],
  [/gemini.*pro/, "gemini-3.1-pro-preview"],
  [/mistral.*large/, "mistral-large-4"],
  [/mistral.*(nano|small|tiny)/, "mistral-5-nano"],
  [/mistral.*(flash|medium)/, "mistral-5-flash"],
  [/deepseek.*(pro|r1|reasoner)/, "deepseek-v4-pro-0813"],
  [/deepseek.*(flash|chat|v3)/, "deepseek-v4.1-flash-1017"],
];

/** Maps the model name a person wrote to a priced catalog model, if any. */
export function resolveModel(
  name: string | null,
  catalog: readonly Model[],
): ModelMatch {
  const wanted = name ? normalize(name) : "";
  if (wanted.length === 0) return { kind: "none", modelId: null };

  const exact = catalog.find(
    (model) =>
      normalize(model.id) === wanted || normalize(model.displayName) === wanted,
  );
  if (exact) return { kind: "exact", modelId: exact.id };

  for (const [pattern, modelId] of ALIAS_RULES) {
    if (pattern.test(wanted) && catalog.some((model) => model.id === modelId)) {
      return { kind: "alias", modelId };
    }
  }
  return { kind: "none", modelId: null };
}
