import { formatUsd } from "@/lib/report/format";
import type { ReportResult } from "@/lib/schemas/report";

/**
 * What to do with the result, chosen by how much there is to save. Small or
 * already-efficient setups are told so plainly rather than given a pitch.
 */
export function NextStep({ report }: { report: ReportResult }) {
  if (report.status === "already_efficient") {
    return (
      <section
        aria-labelledby="next-step-title"
        className="rounded-xl border border-border bg-secondary p-5"
      >
        <h3 id="next-step-title" className="text-base font-semibold text-foreground">
          This setup is already efficient
        </h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Self-serve changes would save {formatUsd(report.selfServeSavingsUsd)} a
          month, which is not worth the migration effort. We would rather say so
          than invent a saving. Prices change often, so check back when yours do.
        </p>
      </section>
    );
  }

  if (report.status === "high_savings") {
    return (
      <section
        aria-labelledby="next-step-title"
        className="rounded-xl border border-emerald-700 bg-accent p-5"
      >
        <h3 id="next-step-title" className="text-base font-semibold text-accent-foreground">
          Capture the rest with Meterline
        </h3>
        <p className="mt-2 text-sm leading-6 text-accent-foreground">
          The totals above include a flat 20% committed-use discount from
          Meterline, worth {formatUsd(report.meterlineSavingsUsd)} a month.
          Changes you can make yourself save{" "}
          {formatUsd(report.selfServeSavingsUsd)} a month. Savings at this size
          usually justify a short conversation about routing and capacity.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="next-step-title"
      className="rounded-xl border border-border bg-card p-5"
    >
      <h3 id="next-step-title" className="text-base font-semibold text-foreground">
        Includes Meterline capacity
      </h3>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        The totals above include a flat 20% committed-use discount from
        Meterline, worth {formatUsd(report.meterlineSavingsUsd)} a month after
        the self-serve changes.
      </p>
    </section>
  );
}