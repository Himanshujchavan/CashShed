import type { IntakeErrorCode } from "@/lib/schemas/intake";

/** Plain-language messages. Each one points the person to the manual form. */
export const INTAKE_ERROR_MESSAGES: Readonly<Record<IntakeErrorCode, string>> = {
  disabled: "AI intake is unavailable right now. Enter your workload below.",
  bad_request: "That request could not be read. Enter your workload below.",
  too_long: "That description is too long. Shorten it or enter your workload below.",
  rate_limited:
    "You have used AI intake too many times for now. Enter your workload below or try again later.",
  budget_exhausted:
    "AI intake has reached its daily limit. Enter your workload below.",
  timeout: "AI intake took too long. Try again or enter your workload below.",
  invalid_output:
    "AI intake returned something we could not use. Try rewording it or enter your workload below.",
  no_workload:
    "We could not find an LLM workload in that text. Add the model and how many requests a month, or enter it below.",
  upstream_error:
    "AI intake hit a problem. Try again or enter your workload below.",
};

export const INTAKE_ERROR_STATUS: Readonly<Record<IntakeErrorCode, number>> = {
  disabled: 503,
  bad_request: 400,
  too_long: 413,
  rate_limited: 429,
  budget_exhausted: 503,
  timeout: 504,
  invalid_output: 502,
  no_workload: 422,
  upstream_error: 502,
};

export class IntakeError extends Error {
  constructor(readonly code: IntakeErrorCode) {
    super(code);
    this.name = "IntakeError";
  }
}
