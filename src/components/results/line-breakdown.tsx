import { describeLineChange } from "@/lib/report/explain";
import { formatUsd, taskLabel } from "@/lib/report/format";
import type { LineResult } from "@/lib/schemas/report";
import { OptionsComparison } from "./options-comparison";

function recommendedLabel(line: LineResult): string {
  if (line.modelChangeType === "none") {
    return `Keep ${line.currentModelDisplayName}`;
  }
  return line.streams.map((stream) => stream.modelDisplayName).join(" + ");
}

function LineCard({ line }: { line: LineResult }) {
  const selfServe = line.levers.selfServeSavingsUsd;
  return (
    <article className="space-y-4 rounded-xl border border-border bg-card p-5">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-base font-semibold text-foreground">
          {line.lineName}
        </h4>
        <span className="text-sm text-muted-foreground">
          {taskLabel(line.taskType)}
        </span>
      </header>

      <dl className="grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="text-sm text-muted-foreground">Today</dt>
          <dd className="font-medium text-foreground">
            {line.currentModelDisplayName}
          </dd>
          <dd className="tabular-nums text-foreground">
            {formatUsd(line.levers.baselineUsd)} /month
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Recommended</dt>
          <dd className="font-medium text-foreground">{recommendedLabel(line)}</dd>
          <dd className="tabular-nums text-foreground">
            {formatUsd(line.levers.afterBatchUsd)} /month
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Self-serve saving</dt>
          <dd
            className={
              selfServe > 0
                ? "text-lg font-semibold tabular-nums text-emerald-800"
                : "text-lg font-semibold tabular-nums text-foreground"
            }
          >
            {formatUsd(selfServe)} /month
          </dd>
        </div>
      </dl>

      <p className="text-sm leading-6 text-foreground">
        {describeLineChange(line)}
      </p>

      <details className="group">
        <summary className="cursor-pointer text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          Compare the top {line.topOptions.length} options
        </summary>
        <div className="mt-3">
          <OptionsComparison line={line} />
        </div>
      </details>
    </article>
  );
}

export function LineBreakdown({ lines }: { lines: readonly LineResult[] }) {
  return (
    <section aria-labelledby="lines-title" className="space-y-4">
      <h3 id="lines-title" className="text-lg font-semibold text-foreground">
        Workload by workload
      </h3>
      <div className="space-y-4">
        {lines.map((line) => (
          <LineCard key={line.lineId} line={line} />
        ))}
      </div>
    </section>
  );
}
