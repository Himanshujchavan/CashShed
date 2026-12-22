"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { ReportResult } from "@/lib/schemas/report";
import { SPEND_BANDS } from "@/lib/schemas/lead";

const SPEND_LABELS: Readonly<Record<(typeof SPEND_BANDS)[number], string>> = {
  under_500: "Under $500/month",
  "500_2500": "$500–$2,500/month",
  "2500_10000": "$2,500–$10,000/month",
  "10000_plus": "$10,000+/month",
};

type Props = { report: ReportResult; slug: string };

export function ReportActions({ report, slug }: Props) {
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const isHighSavings = report.status === "high_savings";
  const isPriceAlert = report.status === "already_efficient";
  const reportPath = `/reports/${slug}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSending(true);

    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      email: String(data.get("email") ?? ""),
      companyName: String(data.get("companyName") ?? ""),
      role: String(data.get("role") ?? ""),
      spendBand: String(data.get("spendBand") ?? "") || undefined,
      reportSlug: slug,
      requestCall: isHighSavings && data.get("requestCall") === "on",
      priceAlertOptIn: isPriceAlert && data.get("priceAlertOptIn") === "on",
      website: String(data.get("website") ?? ""),
    };

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof body === "object" &&
          body !== null &&
          "error" in body &&
          typeof body.error === "object" &&
          body.error !== null &&
          "message" in body.error &&
          typeof body.error.message === "string"
            ? body.error.message
            : "Your request could not be completed. Try again.";
        throw new Error(message);
      }

      const emailSent =
        typeof body === "object" &&
        body !== null &&
        "emailSent" in body &&
        body.emailSent === true;
      setNotice(
        emailSent
          ? "Your report link is on its way. Thanks for getting in touch."
          : "Your request was saved, but email is disabled here. Keep this report link open.",
      );
      form.reset();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Your request could not be completed. Try again.",
      );
    } finally {
      setSending(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}${reportPath}`,
      );
      setNotice("Report link copied.");
      setError("");
    } catch {
      setError("Could not copy the link. Copy it from your browser address bar.");
    }
  }

  return (
    <section className="space-y-5 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-foreground">
            Share or save this report
          </h3>
          <a
            href={reportPath}
            className="break-all text-sm text-primary underline underline-offset-2"
          >
            {reportPath}
          </a>
        </div>
        <button
          type="button"
          onClick={copyLink}
          className="rounded-md border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
        >
          Copy link
        </button>
      </div>

      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium text-foreground sm:col-span-2">
          Email
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            className="rounded-md border border-border bg-background px-3 py-2"
          />
        </label>
        <label className="grid gap-1 text-sm font-medium text-foreground">
          Company (optional)
          <input
            name="companyName"
            maxLength={120}
            autoComplete="organization"
            className="rounded-md border border-border bg-background px-3 py-2"
          />
        </label>
        <label className="grid gap-1 text-sm font-medium text-foreground">
          Role (optional)
          <input
            name="role"
            maxLength={80}
            autoComplete="organization-title"
            className="rounded-md border border-border bg-background px-3 py-2"
          />
        </label>
        <label className="grid gap-1 text-sm font-medium text-foreground sm:col-span-2">
          Approximate monthly LLM spend (optional)
          <select
            name="spendBand"
            defaultValue=""
            className="rounded-md border border-border bg-background px-3 py-2"
          >
            <option value="">Prefer not to say</option>
            {SPEND_BANDS.map((band) => (
              <option key={band} value={band}>
                {SPEND_LABELS[band]}
              </option>
            ))}
          </select>
        </label>
        {isHighSavings ? (
          <label className="flex items-start gap-2 text-sm text-foreground sm:col-span-2">
            <input name="requestCall" type="checkbox" className="mt-1" />
            Please contact me about a Meterline call.
          </label>
        ) : null}
        {isPriceAlert ? (
          <label className="flex items-start gap-2 text-sm text-foreground sm:col-span-2">
            <input name="priceAlertOptIn" type="checkbox" className="mt-1" />
            Tell me when prices change for this stack.
          </label>
        ) : null}
        <div
          aria-hidden="true"
          className="absolute -left-[10000px] h-px w-px overflow-hidden"
        >
          <label>
            Leave this field empty
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <button
          type="submit"
          disabled={sending}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60 sm:col-span-2"
        >
          {sending ? "Saving…" : "Email me this report"}
        </button>
        {notice ? (
          <p role="status" className="text-sm text-foreground sm:col-span-2">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive sm:col-span-2">
            {error}
          </p>
        ) : null}
      </form>
    </section>
  );
}
