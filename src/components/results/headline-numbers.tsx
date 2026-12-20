import { formatPercent, formatUsd } from "@/lib/report/format";
import type { ReportResult } from "@/lib/schemas/report";

/** The screenshot moment: annual savings first, spend before and after below. */
export function HeadlineNumbers({ report }: { report: ReportResult }) {
  return (
    <div className="rounded-2xl bg-primary p-6 text-primary-foreground sm:p-8">
      <p className="text-sm text-primary-foreground/80">
        You could save about
      </p>
      <p
        className="mt-1 text-5xl font-semibold tracking-tight text-emerald-300 tabular-nums sm:text-7xl"
        aria-label={`${formatUsd(report.annualSavingsUsd)} per year`}
      >
        {formatUsd(report.annualSavingsUsd)}
        <span className="ml-2 text-xl font-medium text-primary-foreground/70 sm:text-2xl">
          a year
        </span>
      </p>
      <dl className="mt-8 grid gap-6 border-t border-primary-foreground/20 pt-6 sm:grid-cols-3">
        <div>
          <dt className="text-sm text-primary-foreground/80">Spend today</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">
            {formatUsd(report.baselineMonthlyUsd)}
            <span className="text-sm font-normal text-primary-foreground/70">
              {" "}
              /month
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-sm text-primary-foreground/80">Optimised spend</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums">
            {formatUsd(report.finalMonthlyUsd)}
            <span className="text-sm font-normal text-primary-foreground/70">
              {" "}
              /month
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-sm text-primary-foreground/80">Monthly saving</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums text-emerald-300">
            {formatUsd(report.totalSavingsUsd)}
            <span className="text-sm font-normal text-primary-foreground/70">
              {" "}
              ({formatPercent(report.savingsPct)})
            </span>
          </dd>
        </div>
      </dl>
    </div>
  );
}
