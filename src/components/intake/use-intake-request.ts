"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { IntakeClientError, requestIntake } from "@/lib/intake/client";
import type { IntakeErrorCode, IntakeSuccessResponse } from "@/lib/schemas/intake";

type IntakeState = {
  status: "idle" | "loading" | "error";
  error: { code: IntakeErrorCode; message: string } | null;
};

/** Runs one intake request at a time and reports a plain-language error. */
export function useIntakeRequest() {
  const [state, setState] = useState<IntakeState>({ status: "idle", error: null });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const submit = useCallback(
    async (description: string): Promise<IntakeSuccessResponse | null> => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      setState({ status: "loading", error: null });
      try {
        const result = await requestIntake(description, current.signal);
        setState({ status: "idle", error: null });
        return result;
      } catch (error) {
        if (current.signal.aborted) return null;
        setState({
          status: "error",
          error:
            error instanceof IntakeClientError
              ? { code: error.code, message: error.message }
              : {
                  code: "upstream_error",
                  message: "AI intake hit a problem. Enter your workload below.",
                },
        });
        return null;
      }
    },
    [],
  );

  return { ...state, submit };
}
