"use client";

import { useCallback, useEffect, useReducer } from "react";
import type { WorkloadDraftLine } from "@/lib/schemas/workload";
import {
  STORAGE_KEY,
  STORAGE_UNAVAILABLE_MESSAGE,
  draftReducer,
  initialDraftState,
  parseSavedDraft,
} from "./workload-draft";

/** Holds the workload draft and keeps it in localStorage across reloads. */
export function useWorkloadDraft() {
  const [state, dispatch] = useReducer(draftReducer, initialDraftState);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      const draft = saved === null ? null : parseSavedDraft(saved);
      dispatch({
        type: "hydrate",
        draft: draft ?? { lines: [] },
        shouldPersist: saved === null,
        persistenceAvailable: true,
        notice:
          saved !== null && draft === null
            ? {
                text: "The saved draft could not be read. Add a workload to start a fresh draft.",
                isError: true,
              }
            : null,
      });
    } catch {
      dispatch({
        type: "hydrate",
        draft: { lines: [] },
        shouldPersist: false,
        persistenceAvailable: false,
        notice: { text: STORAGE_UNAVAILABLE_MESSAGE, isError: true },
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

  const addLine = useCallback(
    () => dispatch({ type: "add-line", id: crypto.randomUUID() }),
    [],
  );
  const removeLine = useCallback(
    (id: string) => dispatch({ type: "remove-line", id }),
    [],
  );
  const updateLine = useCallback(
    (id: string, changes: Partial<WorkloadDraftLine>) =>
      dispatch({ type: "update-line", id, changes }),
    [],
  );
  const replaceLines = useCallback(
    (lines: readonly WorkloadDraftLine[]) =>
      dispatch({ type: "replace-lines", lines }),
    [],
  );

  const appendLines = useCallback(
    (lines: readonly WorkloadDraftLine[]) =>
      dispatch({ type: "append-lines", lines }),
    [],
  );

  return {
    draft: state.draft,
    hydrated: state.hydrated,
    notice: state.notice,
    addLine,
    removeLine,
    updateLine,
    replaceLines,
    appendLines,
  };
}
