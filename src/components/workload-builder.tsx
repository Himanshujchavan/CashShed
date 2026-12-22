"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { IntakePanel } from "@/components/intake/intake-panel";
import { IntakeReview } from "@/components/intake/intake-review";
import { ReportView } from "@/components/results/report-view";
import { WORKLOAD_PRESETS } from "@/data/presets";
import type { IntakeSuccessResponse } from "@/lib/schemas/intake";
import {
  MAX_WORKLOAD_LINES,
  WorkloadInputSchema,
  type WorkloadDraftLine,
} from "@/lib/schemas/workload";
import {
  collectFieldErrors,
  firstErrorDomId,
  type FieldErrors,
} from "./workload/field-errors";
import { useReportRequest } from "./workload/use-report-request";
import { useWorkloadDraft } from "./workload/use-workload-draft";
import { providerForModel } from "./workload/model-options";
import { presetToDraftLines } from "./workload/workload-draft";
import { WorkloadLineFieldset } from "./workload/workload-line-fieldset";

export function WorkloadBuilder() {
  const {
    draft,
    hydrated,
    notice,
    addLine,
    removeLine,
    updateLine,
    replaceLines,
    appendLines,
  } = useWorkloadDraft();
  const request = useReportRequest();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const reportHeading = useRef<HTMLHeadingElement>(null);
  const reviewCount = useRef(0);
  const [review, setReview] = useState<{
    id: number;
    assumptions: readonly string[];
    warnings: readonly string[];
  } | null>(null);
  // Fields AI intake estimated, per line id. Editing a field clears its badge.
  const [inferred, setInferred] = useState<Record<string, readonly string[]>>({});

  // Move focus to the results so keyboard and screen-reader users land on them.
  useEffect(() => {
    if (request.report) reportHeading.current?.focus();
  }, [request.report]);

  const parsed = WorkloadInputSchema.safeParse(draft);
  const isStale =
    request.submittedKey !== null &&
    (!parsed.success || JSON.stringify(parsed.data) !== request.submittedKey);
  const isLoading = request.status === "loading";

  const handleLineChange = useCallback(
    (id: string, changes: Partial<WorkloadDraftLine>) => {
      updateLine(id, changes);
      setInferred((previous) => {
        const current = previous[id];
        if (!current) return previous;
        const edited = new Set(Object.keys(changes));
        // Changing the provider also resets the model, so both are now the person's own.
        if (edited.has("currentProvider")) edited.add("currentModelId");
        return {
          ...previous,
          [id]: current.filter((field) => !edited.has(field)),
        };
      });
      setFieldErrors((previous) => {
        const lineErrors = previous[id];
        if (!lineErrors) return previous;
        const remaining = { ...lineErrors };
        for (const key of Object.keys(changes)) delete remaining[key];
        return { ...previous, [id]: remaining };
      });
    },
    [updateLine],
  );

  function handleIntakeResult(result: IntakeSuccessResponse) {
    const room = MAX_WORKLOAD_LINES - draft.lines.length;
    const accepted = result.lines.slice(0, Math.max(0, room));
    const warnings = [...result.warnings];
    if (accepted.length < result.lines.length) {
      warnings.push(
        `Only ${accepted.length} of ${result.lines.length} workloads fit, since a report holds at most ${MAX_WORKLOAD_LINES}. Remove a workload to add the rest.`,
      );
    }
    const newLines = accepted.map((line) => ({
      ...line,
      id: crypto.randomUUID(),
      currentModelId: line.currentModelId ?? "",
      currentProvider: providerForModel(line.currentModelId ?? ""),
    }));
    const newInferred: Record<string, readonly string[]> = {};
    newLines.forEach((line, index) => {
      const fields = result.inferred[String(index)];
      if (fields) newInferred[line.id] = fields;
    });
    appendLines(newLines);
    setInferred((previous) => ({ ...previous, ...newInferred }));
    reviewCount.current += 1;
    setReview({ id: reviewCount.current, assumptions: result.assumptions, warnings });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!parsed.success) {
      const collected = collectFieldErrors(draft, parsed.error.issues);
      setFieldErrors(collected.fieldErrors);
      setFormErrors(collected.formErrors);
      const target = firstErrorDomId(draft, collected.fieldErrors);
      if (target) document.getElementById(target)?.focus();
      return;
    }
    setFieldErrors({});
    setFormErrors([]);
    void request.submit(parsed.data);
  }

  const hasFieldErrors = Object.values(fieldErrors).some(
    (errors) => Object.keys(errors).length > 0,
  );

  return (
    <>
      <section
        id="workload-builder"
        aria-labelledby="workload-builder-title"
        className="w-full max-w-3xl rounded-xl border border-border bg-card p-5 shadow-sm sm:p-7"
      >
        <div className="mb-6 space-y-2">
          <h2
            id="workload-builder-title"
            className="text-xl font-semibold tracking-tight text-foreground"
          >
            Enter your LLM usage
          </h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Describe your usage in words, or add one line per workload. Your
            draft is stored only in this browser, and no login is needed.
          </p>
        </div>

        <IntakePanel onResult={handleIntakeResult} disabled={!hydrated} />

        {review ? (
          <div className="mb-6">
            <IntakeReview
              key={review.id}
              assumptions={review.assumptions}
              warnings={review.warnings}
            />
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {draft.lines.map((line, index) => (
            <WorkloadLineFieldset
              key={line.id}
              line={line}
              index={index}
              errors={fieldErrors[line.id] ?? {}}
              inferred={new Set(inferred[line.id] ?? [])}
              onChange={(changes) => handleLineChange(line.id, changes)}
              onRemove={() => removeLine(line.id)}
            />
          ))}

          {hydrated && draft.lines.length === 0 ? (
            <div className="space-y-3 rounded-lg border border-dashed border-border p-4">
              <p className="text-sm text-muted-foreground">
                Add a workload to start, or load an example to see a report
                straight away.
              </p>
              <div className="flex flex-wrap gap-3">
                {WORKLOAD_PRESETS.map((preset) => (
                  <Button
                    key={preset.id}
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      replaceLines(
                        presetToDraftLines(preset, () => crypto.randomUUID()),
                      )
                    }
                  >
                    Load example: {preset.label}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={!hydrated || draft.lines.length >= MAX_WORKLOAD_LINES}
              onClick={addLine}
            >
              Add workload
            </Button>
            <Button
              type="submit"
              disabled={!hydrated || draft.lines.length === 0 || isLoading}
            >
              {isLoading ? "Calculating…" : "Calculate savings"}
            </Button>
          </div>

          {notice ? (
            <p
              role={notice.isError ? "alert" : "status"}
              className={
                notice.isError
                  ? "text-sm font-medium text-destructive"
                  : "text-sm font-medium text-foreground"
              }
            >
              {notice.text}
            </p>
          ) : null}

          {hasFieldErrors || formErrors.length > 0 ? (
            <div role="alert" className="space-y-1 text-sm font-medium text-destructive">
              <p>Fix the highlighted fields, then calculate again.</p>
              {formErrors.map((message) => (
                <p key={message}>{message}</p>
              ))}
            </div>
          ) : null}

          {request.error ? (
            <div role="alert" className="space-y-1 text-sm font-medium text-destructive">
              <p>{request.error.message}</p>
              {request.error.details.map((detail) => (
                <p key={detail} className="font-normal">
                  {detail}
                </p>
              ))}
            </div>
          ) : null}
        </form>
      </section>

      {request.report ? (
        <ReportView
          report={request.report.report}
          slug={request.report.slug}
          headingRef={reportHeading}
          isStale={isStale}
        />
      ) : null}
    </>
  );
}
