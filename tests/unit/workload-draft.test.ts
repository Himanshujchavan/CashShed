import { describe, expect, it } from "vitest";
import { WORKLOAD_PRESETS } from "@/data/presets";
import { MODEL_CATALOG, getProductionModels } from "@/data/models";
import {
  collectFieldErrors,
  firstErrorDomId,
} from "@/components/workload/field-errors";
import {
  createEmptyLine,
  draftReducer,
  initialDraftState,
  inputTokensChange,
  presetToDraftLines,
} from "@/components/workload/workload-draft";
import {
  MAX_WORKLOAD_LINES,
  WorkloadInputSchema,
} from "@/lib/schemas/workload";

describe("draft reducer", () => {
  it("adds lines up to the maximum and no further", () => {
    let state = initialDraftState;
    for (let i = 0; i < MAX_WORKLOAD_LINES + 3; i += 1) {
      state = draftReducer(state, { type: "add-line", id: `line-${i}` });
    }
    expect(state.draft.lines).toHaveLength(MAX_WORKLOAD_LINES);
  });

  it("rejects an update that breaks the draft schema and keeps the old value", () => {
    const withLine = draftReducer(initialDraftState, {
      type: "add-line",
      id: "a",
    });
    const next = draftReducer(withLine, {
      type: "update-line",
      id: "a",
      changes: { requestsPerMonth: -1 },
    });
    expect(next.draft.lines[0]?.requestsPerMonth).toBe(0);
    expect(next.notice?.isError).toBe(true);
  });

  it("marks the draft for persistence after a valid change", () => {
    const state = draftReducer(
      { ...initialDraftState, hydrated: true },
      { type: "add-line", id: "a" },
    );
    expect(state.shouldPersist).toBe(true);
  });
});

describe("input token edits", () => {
  it("leaves the shared prefix alone unless it would exceed the input", () => {
    expect(inputTokensChange({ sharedPrefixTokens: 500 }, 3_100)).toEqual({
      avgInputTokens: 3_100,
    });
    expect(inputTokensChange({ sharedPrefixTokens: 500 }, 200)).toEqual({
      avgInputTokens: 200,
      sharedPrefixTokens: 200,
    });
  });
});

describe("field errors", () => {
  it("maps schema issues onto the line and field they belong to", () => {
    const draft = { lines: [createEmptyLine("a"), createEmptyLine("b")] };
    const parsed = WorkloadInputSchema.safeParse(draft);
    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    const { fieldErrors } = collectFieldErrors(draft, parsed.error.issues);
    expect(fieldErrors.a?.currentModelId).toBeDefined();
    expect(fieldErrors.b?.requestsPerMonth).toBeDefined();
  });

  it("finds the first invalid input in form order", () => {
    const draft = { lines: [createEmptyLine("a")] };
    const parsed = WorkloadInputSchema.safeParse(draft);
    if (parsed.success) throw new Error("expected validation to fail");
    const { fieldErrors } = collectFieldErrors(draft, parsed.error.issues);
    expect(firstErrorDomId(draft, fieldErrors)).toBe("line-a-name");
  });

  it("focuses the provider when the model is missing, since the model select is disabled", () => {
    const draft = {
      lines: [
        {
          ...createEmptyLine("a"),
          name: "Bot",
          requestsPerMonth: 10,
          avgInputTokens: 10,
        },
      ],
    };
    const parsed = WorkloadInputSchema.safeParse(draft);
    if (parsed.success) throw new Error("expected validation to fail");
    const { fieldErrors } = collectFieldErrors(draft, parsed.error.issues);
    expect(Object.keys(fieldErrors.a ?? {})[0]).toBe("currentModelId");
    expect(firstErrorDomId(draft, fieldErrors)).toBe("line-a-currentProvider");
    const withProvider = { lines: [{ ...draft.lines[0]!, currentProvider: "OpenAI" }] };
    expect(firstErrorDomId(withProvider, fieldErrors)).toBe("line-a-currentModelId");
  });

  it("reports an empty workload as a form-level error", () => {
    const parsed = WorkloadInputSchema.safeParse({ lines: [] });
    if (parsed.success) throw new Error("expected validation to fail");
    const { formErrors } = collectFieldErrors({ lines: [] }, parsed.error.issues);
    expect(formErrors.length).toBeGreaterThan(0);
  });
});

describe("workload presets", () => {
  const pricedIds = new Set(
    getProductionModels(MODEL_CATALOG).map((model) => model.id),
  );

  it("only reference models that have verified prices", () => {
    for (const preset of WORKLOAD_PRESETS) {
      for (const line of preset.lines) {
        expect(pricedIds.has(line.currentModelId)).toBe(true);
      }
    }
  });

  it("produce a workload that passes submission validation", () => {
    for (const preset of WORKLOAD_PRESETS) {
      let n = 0;
      const lines = presetToDraftLines(preset, () => `id-${n++}`);
      expect(WorkloadInputSchema.safeParse({ lines }).success).toBe(true);
      expect(lines.every((line) => line.currentProvider !== "")).toBe(true);
    }
  });
});
