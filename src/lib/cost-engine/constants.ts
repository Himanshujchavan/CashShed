import type { TaskType } from "@/lib/schemas/workload";

export const METERLINE_DISCOUNT = 0.20;
export const MIN_SAVINGS_USD = 50;
export const HIGH_SAVINGS_USD = 1000;

// Routing share is only used for good_enough or cheaper quality requirements.
// Classification/extraction are conservative routing targets because their
// outputs are often mechanically verifiable. Chat and summarization retain
// more traffic on the current model. Coding and agentic work stay mostly
// pinned to the current model until direct evidence supports routing.
export const ROUTING_EASY_SHARE: Readonly<Record<TaskType, number>> = {
  classification: 0.50,
  extraction: 0.50,
  summarization: 0.20,
  rag: 0.20,
  chat: 0.10,
  coding: 0.05,
  agentic: 0,
};
