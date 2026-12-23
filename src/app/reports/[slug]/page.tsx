import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportView } from "@/components/results/report-view";
import { getPublicReport } from "@/lib/report/store";

type Props = { params: Promise<{ slug: string }> };

async function loadReport(params: Props["params"]) {
  const { slug } = await params;
  const report = await getPublicReport(slug);
  if (!report) notFound();
  return report;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const report = await loadReport(params);
  const title = `Save ${new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(report.result.annualSavingsUsd)} a year on LLM spend`;
  const description =
    "A shareable TokenTrim report with model options and transparent LLM cost savings.";
  const image = `/reports/${report.slug}/opengraph-image`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

async function PublicReport({ params }: Props) {
  const report = await loadReport(params);
  return (
    <ReportView
      report={report.result}
      slug={report.slug}
    />
  );
}

export default function SharedReportPage({ params }: Props) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col items-center gap-8 px-4 py-12 sm:px-6">
      <header className="w-full max-w-3xl">
        <Link href="/" className="text-sm font-semibold text-foreground">
          TokenTrim by Meterline
        </Link>
      </header>
      <Suspense
        fallback={
          <p role="status" className="text-sm text-muted-foreground">
            Loading shared report…
          </p>
        }
      >
        <PublicReport params={params} />
      </Suspense>
    </main>
  );
}
