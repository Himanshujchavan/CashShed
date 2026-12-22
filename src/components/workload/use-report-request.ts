"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ReportRequestError, requestReport } from "@/lib/report/client";
import type { CreateReportResponse } from "@/lib/schemas/report";
import type { WorkloadInput } from "@/lib/schemas/workload";

type RequestError = { message: string; details: readonly string[] };

type RequestState = {
  status: "idle" | "loading" | "success" | "error";
  report: CreateReportResponse | null;
  /** Serialized workload the current report was calculated from. */
  submittedKey: string | null;
  error: RequestError | null;
};

const idle: RequestState = {
  status: "idle",
  report: null,
  submittedKey: null,
  error: null,
};

/** Requests a report and keeps only the latest in-flight request alive. */
export function useReportRequest() {
  const [state, setState] = useState<RequestState>(idle);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const submit = useCallback(async (workload: WorkloadInput) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setState((previous) => ({ ...previous, status: "loading", error: null }));

    try {
      const report = await requestReport(workload, current.signal);
      setState({
        status: "success",
        report,
        submittedKey: JSON.stringify(workload),
        error: null,
      });
    } catch (error) {
      if (current.signal.aborted) return;
      setState((previous) => ({
        ...previous,
        status: "error",
        error:
          error instanceof ReportRequestError
            ? { message: error.message, details: error.details }
            : { message: "Something went wrong. Try again.", details: [] },
      }));
    }
  }, []);

  return { ...state, submit };
}
