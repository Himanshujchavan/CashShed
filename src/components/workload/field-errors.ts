import type { WorkloadDraft } from "@/lib/schemas/workload";

export type LineFieldErrors = Partial<Record<string, string>>;
export type FieldErrors = Readonly<Record<string, LineFieldErrors>>;

type Issue = { path: ReadonlyArray<PropertyKey>; message: string };

/**
 * Maps schema issues onto the line and field they belong to, so each message
 * can sit beside its own input. Issues that do not point at a field are
 * returned separately for a form-level message.
 */
export function collectFieldErrors(
  draft: WorkloadDraft,
  issues: readonly Issue[],
): { fieldErrors: FieldErrors; formErrors: string[] } {
  const fieldErrors: Record<string, LineFieldErrors> = {};
  const formErrors: string[] = [];

  for (const issue of issues) {
    const [root, index, field] = issue.path;
    const line =
      root === "lines" && typeof index === "number"
        ? draft.lines[index]
        : undefined;
    if (!line || typeof field !== "string") {
      formErrors.push(issue.message);
      continue;
    }
    const existing = fieldErrors[line.id] ?? {};
    // The first message per field is the most useful one to show.
    fieldErrors[line.id] = { ...existing, [field]: existing[field] ?? issue.message };
  }
  return { fieldErrors, formErrors };
}

export function fieldDomId(lineId: string, field: string): string {
  return `line-${lineId}-${field}`;
}

/**
 * DOM id of the first input that has an error, in form order. The model
 * dropdown is disabled until a provider is chosen and cannot take focus, so a
 * missing model sends focus to the provider dropdown instead.
 */
export function firstErrorDomId(
  draft: WorkloadDraft,
  errors: FieldErrors,
): string | null {
  for (const line of draft.lines) {
    const lineErrors = errors[line.id];
    const field = lineErrors ? Object.keys(lineErrors)[0] : undefined;
    if (!field) continue;
    return field === "currentModelId" && line.currentProvider === ""
      ? fieldDomId(line.id, "currentProvider")
      : fieldDomId(line.id, field);
  }
  return null;
}
