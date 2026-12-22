import type { Ref } from "react";
import type { ReportResult } from "@/lib/schemas/report";
import { Assumptions } from "./assumptions";
import { HeadlineNumbers } from "./headline-numbers";
import { LeverLadder } from "./lever-ladder";
import { LineBreakdown } from "./line-breakdown";
import { NextStep } from "./next-step";
import { ReportActions } from "./report-actions";

type Props = {
  report: ReportResult;
  slug: string;
  /** Lets the page move focus here when a new report arrives. */
  headingRef?: Ref<HTMLHeadingElement>;
  isStale?: boolean;
};

export function ReportView({ report, slug, headingRef, isStale = false }: Props) {
  return (
    <section aria-labelledby="report-title" className="w-full max-w-3xl space-y-8">
      <div className="space-y-2">
        <h2
          id="report-title"
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight text-foreground outline-none"
        >
          Your LLM cost report
        </h2>
        {isStale ? (
          <p role="status" className="text-sm font-medium text-destructive">
            You changed the form after this report. Recalculate to refresh it.
          </p>
        ) : null}
      </div>
      <HeadlineNumbers report={report} />
      <NextStep report={report} />
      <ReportActions report={report} slug={slug} />
      <LeverLadder report={report} />
      <LineBreakdown lines={report.lines} />
      <Assumptions report={report} />
    </section>
  );
}
