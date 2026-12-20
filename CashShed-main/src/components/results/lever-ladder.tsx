import { formatUsd } from "@/lib/report/format";
import { buildLadderRows, summarizeLevers } from "@/lib/report/explain";
import type { ReportResult } from "@/lib/schemas/report";

/**
 * Waterfall from today's spend to the optimised spend. Each row starts where
 * the previous lever stopped, so the bars show levers stacking without
 * double-counting. The figures beside each bar carry the same information
 * for people who cannot see the bars.
 */
export function LeverLadder({ report }: { report: ReportResult }) {
  const baseline = report.baselineMonthlyUsd;
  const rows = buildLadderRows(summarizeLevers(report), baseline);
  if (rows.length === 0) return null;

  return (
    <section aria-labelledby="lever-title" className="space-y-4">
      <div className="space-y-1">
        <h3 id="lever-title" className="text-lg font-semibold text-foreground">
          Where the savings come from
        </h3>
        <p className="text-sm leading-6 text-muted-foreground">
          Levers apply in this order. Each one saves from what is left after the
          one before it, so nothing is counted twice.
        </p>
      </div>
      <ol className="space-y-3">
        {rows.map((row) => (
          <li
            key={row.key}
            className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm"
          >
            <span className="text-foreground">{row.label}</span>
            <span
              aria-hidden="true"
              className="relative block h-3 rounded-full bg-muted"
            >
              {row.widthPct > 0 ? (
                <span
                  className="absolute inset-y-0 rounded-full bg-emerald-600"
                  style={{
                    left: `${row.leftPct}%`,
                    width: `${Math.max(row.widthPct, 1.5)}%`,
                  }}
                />
              ) : null}
            </span>
            <span
              className={
                row.savingsUsd > 0
                  ? "text-right font-medium tabular-nums text-emerald-800"
                  : "text-right tabular-nums text-muted-foreground"
              }
            >
              {row.savingsUsd > 0
                ? `−${formatUsd(row.savingsUsd)}`
                : "Not applicable"}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted-foreground">
        From {formatUsd(baseline)} a month down to{" "}
        <span className="font-medium text-foreground">
          {formatUsd(report.finalMonthlyUsd)}
        </span>
        .
      </p>
    </section>
  );
}
