import type { LineResult, ReportResult } from "@/lib/schemas/report";
import { formatPercent, formatUsd, taskLabel } from "./format";

/** One plain-English sentence explaining what changed for a workload line. */
export function describeLineChange(line: LineResult): string {
  const [first, second] = line.streams;
  const task = taskLabel(line.taskType);

  if (line.modelChangeType === "downgrade" && first) {
    return `Switch to ${first.modelDisplayName}: it meets your quality bar for ${task} at a lower list price.`;
  }

  if (line.modelChangeType === "routing" && first && second) {
    return `Send ${formatPercent(first.share * 100)} of easier ${task} requests to ${first.modelDisplayName} and keep the rest on ${second.modelDisplayName}.`;
  }

  const levers = [
    line.levers.cachingSavingsUsd > 0 ? "prompt caching" : null,
    line.levers.batchSavingsUsd > 0 ? "batch pricing" : null,
  ].filter((name): name is string => name !== null);

  if (levers.length > 0) {
    const saved = line.levers.cachingSavingsUsd + line.levers.batchSavingsUsd;
    return `Keep ${line.currentModelDisplayName}; ${levers.join(" and ")} save about ${formatUsd(saved)} a month.`;
  }

  return (
    line.notes[0] ??
    "No cheaper model meets your quality bar, and no caching or batch saving applies."
  );
}

export type LeverKey =
  | "modelChange"
  | "routing"
  | "caching"
  | "batch"
  | "meterline";

export type LeverContribution = {
  key: LeverKey;
  label: string;
  savingsUsd: number;
};

/** Levers in the order the engine applies them. */
const LEVER_ORDER: ReadonlyArray<{ key: LeverKey; label: string }> = [
  { key: "modelChange", label: "Model downgrade" },
  { key: "routing", label: "Routing" },
  { key: "caching", label: "Prompt caching" },
  { key: "batch", label: "Batch pricing" },
  { key: "meterline", label: "Meterline capacity" },
];

const LEVER_FIELD = {
  modelChange: "modelChangeSavingsUsd",
  routing: "routingSavingsUsd",
  caching: "cachingSavingsUsd",
  batch: "batchSavingsUsd",
  meterline: "meterlineSavingsUsd",
} as const;

/**
 * Sums each lever across lines, in application order. Whole cents are summed
 * so the contributions add up exactly to the report's total savings.
 */
export function summarizeLevers(
  report: ReportResult,
): readonly LeverContribution[] {
  return LEVER_ORDER.map(({ key, label }) => {
    const cents = report.lines.reduce(
      (sum, line) => sum + Math.round(line.levers[LEVER_FIELD[key]] * 100),
      0,
    );
    return { key, label, savingsUsd: cents / 100 };
  });
}

export type LadderRow = LeverContribution & {
  /** Where this lever's bar starts and how wide it is, as % of today's spend. */
  leftPct: number;
  widthPct: number;
};

/**
 * Lays levers out as a waterfall: each bar begins where the previous lever
 * stopped, so the bars visibly stack instead of overlapping.
 */
export function buildLadderRows(
  levers: readonly LeverContribution[],
  baselineUsd: number,
): readonly LadderRow[] {
  if (baselineUsd <= 0) return [];
  const rows: LadderRow[] = [];
  let remaining = baselineUsd;
  for (const lever of levers) {
    const before = remaining;
    remaining = Math.max(0, before - lever.savingsUsd);
    rows.push({
      ...lever,
      leftPct: (remaining / baselineUsd) * 100,
      widthPct: ((before - remaining) / baselineUsd) * 100,
    });
  }
  return rows;
}
