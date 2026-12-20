import { ArrowRight, Calculator, ShieldCheck, Sparkles } from "lucide-react";
import { WorkloadBuilder } from "@/components/workload-builder";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground"
            >
              T
            </span>
            <div>
              <span className="text-base font-semibold tracking-tight text-foreground">
                TokenTrim
              </span>
              <span className="ml-2 text-xs font-medium text-muted-foreground">
                by Meterline
              </span>
            </div>
          </div>
          <span className="rounded-full border border-border bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
            No login required
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center gap-12 px-4 py-16 sm:px-6">
        <div className="max-w-2xl space-y-6">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Deterministic LLM FinOps calculator
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
            See where your LLM spend actually goes — and how to cut it safely.
          </h1>
          <p className="text-base leading-7 text-muted-foreground sm:text-lg">
            Describe your workloads in plain English or enter token volumes
            directly. TokenTrim runs transparent, deterministic cost math across
            model right-sizing, prompt caching, batch deferral, and Meterline
            committed-use pricing.
          </p>
          <a
            href="#workload-builder"
            className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Start a workload
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
          <div className="grid gap-4 pt-4 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-card p-4">
              <Calculator
                className="mb-2 h-5 w-5 text-foreground"
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold text-foreground">
                Ordered levers
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Exact cent-rounded breakdown with zero double-counting across
                optimization stages.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <ShieldCheck
                className="mb-2 h-5 w-5 text-foreground"
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold text-foreground">
                Quality guardrails
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Frontier workloads stay frontier. Routing only applies where
                your quality bar allows it.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4">
              <ArrowRight
                className="mb-2 h-5 w-5 text-foreground"
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold text-foreground">
                Shareable reports
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Public savings links and Open Graph cards with zero PII exposed.
              </p>
            </div>
          </div>
        </div>
        <WorkloadBuilder />
      </main>

      <footer className="border-t border-border py-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 text-xs text-muted-foreground sm:px-6">
          <span>TokenTrim by Meterline</span>
          <span>Prices checked 2026-12-19</span>
        </div>
      </footer>
    </div>
  );
}
