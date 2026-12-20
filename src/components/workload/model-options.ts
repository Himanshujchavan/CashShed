import { MODEL_CATALOG, getProductionModels, type Model } from "@/data/models";

/** Only source-verified models can be selected, priced, or recommended. */
export const pricedModels: readonly Model[] = getProductionModels(MODEL_CATALOG);

export const modelProviders: readonly string[] = [
  ...new Set(pricedModels.map((model) => model.provider)),
];

export function modelsForProvider(provider: string): readonly Model[] {
  return pricedModels.filter((model) => model.provider === provider);
}

export function providerForModel(modelId: string): string {
  return pricedModels.find((model) => model.id === modelId)?.provider ?? "";
}
