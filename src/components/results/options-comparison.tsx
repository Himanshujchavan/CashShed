import {
  formatPer1M,
  formatUsd,
  tierLabel,
} from "@/lib/report/format";
import type { LineResult } from "@/lib/schemas/report";

/** Top three models for one line: price, quality tier, and the trade-off. */
export function OptionsComparison({ line }: { line: LineResult }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
        <caption className="sr-only">
          Top model options for {line.lineName}
        </caption>
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th scope="col" className="py-2 pr-4 font-medium">Model</th>
            <th scope="col" className="py-2 pr-4 font-medium">Quality tier</th>
            <th scope="col" className="py-2 pr-4 font-medium">
              List price per 1M tokens (in / out)
            </th>
            <th scope="col" className="py-2 pr-4 text-right font-medium">
              Monthly cost
            </th>
            <th scope="col" className="py-2 font-medium">Trade-off</th>
          </tr>
        </thead>
        <tbody>
          {line.topOptions.map((option) => (
            <tr
              key={option.modelId}
              className="border-b border-border align-top last:border-0"
            >
              <th scope="row" className="py-3 pr-4 font-medium text-foreground">
                {option.displayName}
                <span className="block text-xs font-normal text-muted-foreground">
                  {option.provider}
                  {option.isCurrent ? " · current" : ""}
                </span>
              </th>
              <td className="py-3 pr-4 text-foreground">
                {tierLabel(option.qualityTier)}
              </td>
              <td className="py-3 pr-4 tabular-nums text-foreground">
                {formatPer1M(option.inputPer1M)} / {formatPer1M(option.outputPer1M)}
              </td>
              <td className="py-3 pr-4 text-right tabular-nums text-foreground">
                {formatUsd(option.selfServeMonthlyUsd)}
              </td>
              <td className="py-3 leading-5 text-muted-foreground">
                {option.tradeOffNote}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
