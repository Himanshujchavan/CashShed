import { METERLINE_DISCOUNT } from "@/lib/cost-engine/constants";
import type { ReportResult } from "@/lib/schemas/report";

/** Plain statement of what the numbers assume, so they can be trusted or challenged. */
export function Assumptions({ report }: { report: ReportResult }) {
  return (
    <section aria-labelledby="assumptions-title" className="space-y-2">
      <h3 id="assumptions-title" className="text-base font-semibold text-foreground">
        How these numbers are calculated
      </h3>
      <ul className="list-disc space-y-1 pl-5 text-sm leading-6 text-muted-foreground">
        <li>
          Costs use published list prices per million tokens, checked{" "}
          {report.priceBookVersion}. Tiered or long-context rates are applied
          only where the price book records them.
        </li>
        <li>
          Levers apply in order: model change or routing, then caching, then
          batch, then Meterline. Caching and batch are never counted on a model
          you are replacing.
        </li>
        <li>
          Meterline capacity assumes a flat {Math.round(METERLINE_DISCOUNT * 100)}%
          discount on list price after the other levers.
        </li>
        <li>
          Quality tiers come from each provider&apos;s model class, not from
          task benchmarks. Test any recommended model on your own prompts
          before switching.
        </li>
      </ul>
    </section>
  );
}
