import {
  MAX_WORKLOAD_LINES,
  WorkloadDraftSchema,
  type WorkloadDraft,
  type WorkloadDraftLine,
} from "@/lib/schemas/workload";
import { WORKLOAD_PRESETS, type WorkloadPreset } from "@/data/presets";
import { providerForModel } from "./model-options";

export const STORAGE_KEY = "meterline:workload-draft:v1";

export const STORAGE_UNAVAILABLE_MESSAGE =
  "Draft storage is unavailable in this browser. You can continue, but your changes will not be saved.";

export type Notice = { text: string; isError: boolean } | null;

export type DraftState = {
  draft: WorkloadDraft;
  hydrated: boolean;
  shouldPersist: boolean;
  persistenceAvailable: boolean;
  notice: Notice;
};

export type DraftAction =
  | {
      type: "hydrate";
      draft: WorkloadDraft;
      shouldPersist: boolean;
      persistenceAvailable: boolean;
      notice: Notice;
    }
  | { type: "add-line"; id: string }
  | { type: "remove-line"; id: string }
  | { type: "update-line"; id: string; changes: Partial<WorkloadDraftLine> }
  | { type: "replace-lines"; lines: readonly WorkloadDraftLine[] }
  | { type: "append-lines"; lines: readonly WorkloadDraftLine[] }
  | { type: "storage-error" };

export const initialDraftState: DraftState = {
  draft: { lines: [] },
  hydrated: false,
  shouldPersist: false,
  persistenceAvailable: true,
  notice: null,
};

export function createEmptyLine(id: string): WorkloadDraftLine {
  return {
    id,
    name: "",
    taskType: "chat",
    currentModelId: "",
    currentProvider: "",
    requestsPerMonth: 0,
    avgInputTokens: 0,
    avgOutputTokens: 0,
    sharedPrefixTokens: 0,
    deferrable24hShare: 0,
    qualityRequirement: "good_enough",
  };
}

/** Turns a preset into editable draft lines with fresh IDs. */
export function presetToDraftLines(
  preset: WorkloadPreset,
  makeId: () => string,
): WorkloadDraftLine[] {
  return preset.lines.map((line) => ({
    ...line,
    id: makeId(),
    currentProvider: providerForModel(line.currentModelId),
  }));
}

export function findPreset(id: string): WorkloadPreset | undefined {
  return WORKLOAD_PRESETS.find((preset) => preset.id === id);
}

/**
 * Changes to apply when input tokens are edited. The shared prefix is only
 * touched when it would otherwise exceed the new input size, so editing one
 * field does not silently mark another as reviewed.
 */
export function inputTokensChange(
  line: Pick<WorkloadDraftLine, "sharedPrefixTokens">,
  avgInputTokens: number,
): Partial<WorkloadDraftLine> {
  return line.sharedPrefixTokens > avgInputTokens
    ? { avgInputTokens, sharedPrefixTokens: avgInputTokens }
    : { avgInputTokens };
}

export function parseSavedDraft(value: string): WorkloadDraft | null {
  let json: unknown;
  try {
    json = JSON.parse(value);
  } catch {
    return null;
  }
  const parsed = WorkloadDraftSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

function persistable(state: DraftState, draft: WorkloadDraft): DraftState {
  return {
    ...state,
    draft,
    shouldPersist: state.persistenceAvailable,
    notice: null,
  };
}

export function draftReducer(
  state: DraftState,
  action: DraftAction,
): DraftState {
  switch (action.type) {
    case "hydrate":
      return {
        ...state,
        draft: action.draft,
        hydrated: true,
        shouldPersist: action.shouldPersist,
        persistenceAvailable: action.persistenceAvailable,
        notice: action.notice,
      };
    case "add-line":
      if (state.draft.lines.length >= MAX_WORKLOAD_LINES) return state;
      return persistable(state, {
        lines: [...state.draft.lines, createEmptyLine(action.id)],
      });
    case "remove-line":
      return persistable(state, {
        lines: state.draft.lines.filter((line) => line.id !== action.id),
      });
    case "replace-lines":
      return persistable(state, {
        lines: action.lines.slice(0, MAX_WORKLOAD_LINES),
      });
    case "append-lines":
      return persistable(state, {
        lines: [...state.draft.lines, ...action.lines].slice(
          0,
          MAX_WORKLOAD_LINES,
        ),
      });
    case "update-line": {
      const draft = {
        lines: state.draft.lines.map((line) =>
          line.id === action.id ? { ...line, ...action.changes } : line,
        ),
      };
      const parsed = WorkloadDraftSchema.safeParse(draft);
      if (!parsed.success) {
        return {
          ...state,
          notice: {
            text:
              parsed.error.issues[0]?.message ??
              "Check the workload details and try again.",
            isError: true,
          },
        };
      }
      return persistable(state, draft);
    }
    case "storage-error":
      return {
        ...state,
        persistenceAvailable: false,
        shouldPersist: false,
        notice: { text: STORAGE_UNAVAILABLE_MESSAGE, isError: true },
      };
  }
}
