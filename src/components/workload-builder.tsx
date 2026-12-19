"use client";

import { useEffect, useReducer } from "react";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  MAX_WORKLOAD_LINES,
  QualityRequirementSchema,
  TaskTypeSchema,
  WorkloadDraftSchema,
  WorkloadInputSchema,
  type WorkloadDraft,
  type WorkloadDraftLine,
} from "@/lib/schemas/workload";
import { Button } from "@/components/ui/button";
import { getProductionModels } from "@/data/models";

const STORAGE_KEY = "meterline:workload-draft:v1";
const pricedModels = getProductionModels();
const modelProviders = [...new Set(pricedModels.map((model) => model.provider))];

type BuilderState = {
  draft: WorkloadDraft;
  hydrated: boolean;
  shouldPersist: boolean;
  persistenceAvailable: boolean;
  message: string | null;
  messageIsError: boolean;
};

type BuilderAction =
  | {
      type: "hydrate";
      draft: WorkloadDraft;
      shouldPersist: boolean;
      persistenceAvailable: boolean;
      message: string | null;
    }
  | { type: "add-line"; id: string }
  | { type: "remove-line"; id: string }
  | {
      type: "update-line";
      id: string;
      changes: Partial<WorkloadDraftLine>;
    }
  | { type: "set-message"; message: string; isError: boolean }
  | { type: "storage-error" };

const initialState: BuilderState = {
  draft: { lines: [] },
  hydrated: false,
  shouldPersist: false,
  persistenceAvailable: true,
  message: null,
  messageIsError: false,
};

function createEmptyLine(id: string): WorkloadDraftLine {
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

function reducer(state: BuilderState, action: BuilderAction): BuilderState {
  switch (action.type) {
    case "hydrate":
      return {
        ...state,
        draft: action.draft,
        hydrated: true,
        shouldPersist: action.shouldPersist,
        persistenceAvailable: action.persistenceAvailable,
        message: action.message,
        messageIsError: action.message !== null,
      };
    case "add-line":
      if (state.draft.lines.length >= MAX_WORKLOAD_LINES) return state;
      return {
        ...state,
        draft: {
          lines: [...state.draft.lines, createEmptyLine(action.id)],
        },
        shouldPersist: state.persistenceAvailable,
        message: null,
      };
    case "remove-line":
      return {
        ...state,
        draft: {
          lines: state.draft.lines.filter((line) => line.id !== action.id),
        },
        shouldPersist: state.persistenceAvailable,
        message: null,
      };
    case "update-line":
      {
        const draft = {
          lines: state.draft.lines.map((line) =>
            line.id === action.id ? { ...line, ...action.changes } : line,
          ),
        };
        const parsed = WorkloadDraftSchema.safeParse(draft);
        if (!parsed.success) {
          return {
            ...state,
            message:
              parsed.error.issues[0]?.message ??
              "Check the workload details and try again.",
            messageIsError: true,
          };
        }
        return {
          ...state,
          draft,
          shouldPersist: state.persistenceAvailable,
          message: null,
        };
      }
    case "set-message":
      return {
        ...state,
        message: action.message,
        messageIsError: action.isError,
      };
    case "storage-error":
      return {
        ...state,
        persistenceAvailable: false,
        shouldPersist: false,
        message:
          "Draft storage is unavailable in this browser. You can continue, but your changes will not be saved.",
        messageIsError: true,
      };
  }
}

function parseSavedDraft(value: string): WorkloadDraft | null {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(value);
  } catch {
    return null;
  }
  const parsedDraft = WorkloadDraftSchema.safeParse(parsedJson);
  return parsedDraft.success ? parsedDraft.data : null;
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-foreground">
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs leading-5 text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const inputClassName =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

export function WorkloadBuilder() {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === null) {
        dispatch({
          type: "hydrate",
          draft: { lines: [] },
          shouldPersist: true,
          persistenceAvailable: true,
          message: null,
        });
        return;
      }

      const draft = parseSavedDraft(saved);
      dispatch({
        type: "hydrate",
        draft: draft ?? { lines: [] },
        shouldPersist: false,
        persistenceAvailable: true,
        message:
          draft === null
            ? "The saved draft could not be read. Add a workload to start a fresh draft."
            : null,
      });
    } catch {
      dispatch({
        type: "hydrate",
        draft: { lines: [] },
        shouldPersist: false,
        persistenceAvailable: false,
        message:
          "Draft storage is unavailable in this browser. You can continue, but your changes will not be saved.",
      });
    }
  }, []);

  useEffect(() => {
    if (!state.hydrated || !state.shouldPersist) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.draft));
    } catch {
      dispatch({ type: "storage-error" });
    }
  }, [state.draft, state.hydrated, state.shouldPersist]);

  function reviewWorkload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = WorkloadInputSchema.safeParse(state.draft);
    if (!parsed.success) {
      dispatch({
        type: "set-message",
        message:
          parsed.error.issues[0]?.message ??
          "Check the workload details and try again.",
        isError: true,
      });
      return;
    }

    dispatch({
      type: "set-message",
      message:
        "Your workload is valid and saved in this browser. Cost analysis will be available after pricing data is verified.",
      isError: false,
    });
  }

  function updateLine(
    id: string,
    changes: Partial<WorkloadDraftLine>,
  ) {
    dispatch({ type: "update-line", id, changes });
  }

  return (
    <section
      id="workload-builder"
      aria-labelledby="workload-builder-title"
      className="w-full max-w-3xl rounded-xl border border-border bg-card p-5 shadow-sm sm:p-7"
    >
      <div className="mb-6 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Manual workload
        </p>
        <h2
          id="workload-builder-title"
          className="text-xl font-semibold tracking-tight text-foreground"
        >
          Enter your LLM usage
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Start with the model and monthly token volumes you know. Your draft is
          stored only in this browser; no login is needed.
        </p>
      </div>

      <form onSubmit={reviewWorkload} className="space-y-6">
        {state.draft.lines.map((line, index) => {
          const fieldId = (field: string) => `line-${line.id}-${field}`;
          return (
            <fieldset
              key={line.id}
              className="space-y-5 rounded-lg border border-border p-4 sm:p-5"
            >
              <legend className="px-2 text-sm font-semibold text-foreground">
                Workload {index + 1}
              </legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id={fieldId("name")} label="Workload name">
                  <input
                    id={fieldId("name")}
                    className={inputClassName}
                    maxLength={80}
                    value={line.name}
                    onChange={(event) =>
                      updateLine(line.id, { name: event.target.value })
                    }
                    autoComplete="off"
                  />
                </Field>
                <Field
                  id={fieldId("provider")}
                  label="Provider"
                >
                  <select
                    id={fieldId("provider")}
                    className={inputClassName}
                    value={line.currentProvider}
                    disabled={modelProviders.length === 0}
                    onChange={(event) => {
                      const providerModels = pricedModels.filter(
                        (model) => model.provider === event.target.value,
                      );
                      updateLine(line.id, {
                        currentProvider: event.target.value,
                        currentModelId: providerModels[0]?.id ?? "",
                      });
                    }}
                  >
                    <option value="">
                      {modelProviders.length === 0
                        ? "No verified prices yet"
                        : "Choose a provider"}
                    </option>
                    {modelProviders.map((provider) => (
                      <option key={provider} value={provider}>
                        {provider}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  id={fieldId("model")}
                  label="Current model"
                  hint="Only models with source-verified prices are selectable."
                >
                  <select
                    id={fieldId("model")}
                    className={inputClassName}
                    value={line.currentModelId}
                    disabled={
                      !line.currentProvider ||
                      !pricedModels.some(
                        (model) => model.id === line.currentModelId,
                      )
                    }
                    aria-describedby={`${fieldId("model")}-hint`}
                    onChange={(event) => {
                      const model = pricedModels.find(
                        (candidate) =>
                          candidate.id === event.target.value &&
                          candidate.provider === line.currentProvider,
                      );
                      if (model) {
                        updateLine(line.id, { currentModelId: model.id });
                      }
                    }}
                  >
                    <option value="">Choose a model</option>
                    {pricedModels
                      .filter(
                        (model) => model.provider === line.currentProvider,
                      )
                      .map((model) => (
                        <option key={model.id} value={model.id}>
                          {model.displayName}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field id={fieldId("task")} label="Task type">
                  <select
                    id={fieldId("task")}
                    className={inputClassName}
                    value={line.taskType}
                    onChange={(event) => {
                      const parsed = TaskTypeSchema.safeParse(
                        event.target.value,
                      );
                      if (parsed.success) {
                        updateLine(line.id, { taskType: parsed.data });
                      }
                    }}
                  >
                    {TASK_TYPES.map((taskType) => (
                      <option key={taskType} value={taskType}>
                        {taskType.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  id={fieldId("quality")}
                  label="Quality requirement"
                  hint="Routing and model changes will respect this requirement."
                >
                  <select
                    id={fieldId("quality")}
                    className={inputClassName}
                    value={line.qualityRequirement}
                    aria-describedby={`${fieldId("quality")}-hint`}
                    onChange={(event) => {
                      const parsed = QualityRequirementSchema.safeParse(
                        event.target.value,
                      );
                      if (parsed.success) {
                        updateLine(line.id, {
                          qualityRequirement: parsed.data,
                        });
                      }
                    }}
                  >
                    {QUALITY_REQUIREMENTS.map((requirement) => (
                      <option key={requirement} value={requirement}>
                        {requirement.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  id={fieldId("requests")}
                  label="Requests per month"
                >
                  <input
                    id={fieldId("requests")}
                    type="number"
                    className={inputClassName}
                    min={1}
                    max={1_000_000_000}
                    step={1}
                    value={line.requestsPerMonth || ""}
                    onChange={(event) =>
                      updateLine(line.id, {
                        requestsPerMonth: Number(event.target.value) || 0,
                      })
                    }
                  />
                </Field>
                <Field id={fieldId("input")} label="Average input tokens">
                  <input
                    id={fieldId("input")}
                    type="number"
                    className={inputClassName}
                    min={1}
                    max={1_000_000}
                    step={1}
                    value={line.avgInputTokens || ""}
                    onChange={(event) => {
                      const avgInputTokens = Number(event.target.value) || 0;
                      updateLine(line.id, {
                        avgInputTokens,
                        sharedPrefixTokens: Math.min(
                          line.sharedPrefixTokens,
                          avgInputTokens,
                        ),
                      });
                    }}
                  />
                </Field>
                <Field id={fieldId("output")} label="Average output tokens">
                  <input
                    id={fieldId("output")}
                    type="number"
                    className={inputClassName}
                    min={0}
                    max={200_000}
                    step={1}
                    value={line.avgOutputTokens || ""}
                    onChange={(event) =>
                      updateLine(line.id, {
                        avgOutputTokens: Number(event.target.value) || 0,
                      })
                    }
                  />
                </Field>
                <Field
                  id={fieldId("prefix")}
                  label="Shared prompt prefix tokens"
                  hint="Use 0 if requests do not share a reusable prefix."
                >
                  <input
                    id={fieldId("prefix")}
                    type="number"
                    className={inputClassName}
                    min={0}
                    max={1_000_000}
                    step={1}
                    value={line.sharedPrefixTokens}
                    aria-describedby={`${fieldId("prefix")}-hint`}
                    onChange={(event) =>
                      updateLine(line.id, {
                        sharedPrefixTokens: Number(event.target.value) || 0,
                      })
                    }
                  />
                </Field>
                <Field
                  id={fieldId("deferrable")}
                  label="Requests deferrable up to 24 hours (%)"
                  hint="Enter 0–100. Use 0 for real-time workloads."
                >
                  <input
                    id={fieldId("deferrable")}
                    type="number"
                    className={inputClassName}
                    min={0}
                    max={100}
                    step={1}
                    value={Math.round(line.deferrable24hShare * 100)}
                    aria-describedby={`${fieldId("deferrable")}-hint`}
                    onChange={(event) =>
                      updateLine(line.id, {
                        deferrable24hShare:
                          (Number(event.target.value) || 0) / 100,
                      })
                    }
                  />
                </Field>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => dispatch({ type: "remove-line", id: line.id })}
                aria-label={`Remove workload ${index + 1}`}
              >
                Remove workload
              </Button>
            </fieldset>
          );
        })}

        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={
              !state.hydrated ||
              state.draft.lines.length >= MAX_WORKLOAD_LINES
            }
            onClick={() =>
              dispatch({ type: "add-line", id: crypto.randomUUID() })
            }
          >
            Add workload
          </Button>
          <Button type="submit">Review workload</Button>
        </div>

        {state.draft.lines.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Add a workload to start. You can include up to {MAX_WORKLOAD_LINES}{" "}
            lines.
          </p>
        ) : null}
        {state.message ? (
          <p
            role={state.messageIsError ? "alert" : "status"}
            aria-live={state.messageIsError ? "assertive" : "polite"}
            className={
              state.messageIsError
                ? "text-sm font-medium text-destructive"
                : "text-sm font-medium text-foreground"
            }
          >
            {state.message}
          </p>
        ) : null}
      </form>
    </section>
  );
}
