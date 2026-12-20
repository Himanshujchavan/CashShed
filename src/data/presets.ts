import type { WorkloadDraftLine } from "@/lib/schemas/workload";

type PresetLine = Omit<WorkloadDraftLine, "id" | "currentProvider">;

export type WorkloadPreset = {
  id: string;
  label: string;
  description: string;
  /** Provider is looked up from the catalog, so presets only store model IDs. */
  lines: readonly PresetLine[];
};

/**
 * Mirrors the example in the brief: a support bot on a flagship model plus a
 * nightly ticket-tagging job. "200k tickets" is read as 200k requests a month.
 */
export const WORKLOAD_PRESETS: readonly WorkloadPreset[] = [
  {
    id: "support-bot-and-tagging",
    label: "Support bot + ticket tagging",
    description: "40k chats a month with a long system prompt, plus a nightly tagging job.",
    lines: [
      {
        name: "Support bot",
        taskType: "chat",
        currentModelId: "gpt-6.2-sol",
        requestsPerMonth: 40_000,
        avgInputTokens: 3_500,
        avgOutputTokens: 350,
        sharedPrefixTokens: 2_500,
        deferrable24hShare: 0,
        qualityRequirement: "good_enough",
      },
      {
        name: "Nightly ticket tagging",
        taskType: "classification",
        currentModelId: "gpt-6.2-sol",
        requestsPerMonth: 200_000,
        avgInputTokens: 500,
        avgOutputTokens: 20,
        sharedPrefixTokens: 300,
        deferrable24hShare: 1,
        qualityRequirement: "cheapest_that_works",
      },
    ],
  },
];
