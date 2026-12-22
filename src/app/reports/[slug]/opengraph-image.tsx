import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { getPublicReport } from "@/lib/report/store";

export const alt = "TokenTrim LLM savings report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type Props = { params: Promise<{ slug: string }> };

export default async function OpenGraphImage({ params }: Props) {
  const { slug } = await params;
  const report = await getPublicReport(slug);
  if (!report) notFound();

  const annualSavings = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(report.result.annualSavingsUsd);
  const monthlySpend = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(report.result.baselineMonthlyUsd);

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          padding: "64px",
          background: "#111827",
          color: "#f9fafb",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 28, color: "#a7f3d0" }}>
          TOKENTRIM · LLM COST REPORT
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 34, color: "#d1d5db" }}>
            Potential annual savings
          </div>
          <div style={{ fontSize: 112, fontWeight: 700, color: "#6ee7b7" }}>
            {annualSavings}
          </div>
          <div style={{ fontSize: 30, color: "#d1d5db" }}>
            from {monthlySpend} current monthly spend
          </div>
        </div>
        <div style={{ fontSize: 24, color: "#9ca3af" }}>
          Deterministic estimates · Review before changing production
        </div>
      </div>
    ),
    size,
  );
}
