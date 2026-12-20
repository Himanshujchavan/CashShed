const wholeDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const dollarsAndCents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Whole dollars from $100 up, cents below, so small figures stay honest. */
export function formatUsd(value: number): string {
  return Math.abs(value) >= 100
    ? wholeDollars.format(value)
    : dollarsAndCents.format(value);
}

export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

/** Per-million-token price, or an em dash when the price book has none. */
export function formatPer1M(value: number | null): string {
  return value === null ? "—" : `$${value}`;
}

const TASK_LABELS: Readonly<Record<string, string>> = {
  classification: "classification",
  extraction: "extraction",
  summarization: "summarization",
  rag: "RAG / Q&A",
  chat: "chat",
  coding: "code generation",
  agentic: "agentic",
};

export function taskLabel(taskType: string): string {
  return TASK_LABELS[taskType] ?? taskType;
}

const TIER_LABELS: Readonly<Record<string, string>> = {
  frontier: "Frontier",
  good_enough: "Mid tier",
  budget_ok: "Budget tier",
  not_recommended: "Not recommended",
};

export function tierLabel(tier: string): string {
  return TIER_LABELS[tier] ?? tier;
}
