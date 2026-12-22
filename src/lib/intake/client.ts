import { INTAKE_ERROR_MESSAGES } from "./errors";
import {
  IntakeFallbackResponseSchema,
  IntakeSuccessResponseSchema,
  type IntakeErrorCode,
  type IntakeSuccessResponse,
} from "@/lib/schemas/intake";

const REQUEST_TIMEOUT_MS = 15_000;

export class IntakeClientError extends Error {
  constructor(
    readonly code: IntakeErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "IntakeClientError";
  }
}

function fail(code: IntakeErrorCode): never {
  throw new IntakeClientError(code, INTAKE_ERROR_MESSAGES[code]);
}

/** Asks the server to read a plain-English description. Never throws raw errors. */
export async function requestIntake(
  description: string,
  signal?: AbortSignal,
): Promise<IntakeSuccessResponse> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch("/api/intake", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description }),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    return fail(timeout.aborted ? "timeout" : "upstream_error");
  }

  const json: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const fallback = IntakeFallbackResponseSchema.safeParse(json);
    if (fallback.success) {
      throw new IntakeClientError(fallback.data.code, fallback.data.reason);
    }
    return fail("upstream_error");
  }

  const parsed = IntakeSuccessResponseSchema.safeParse(json);
  return parsed.success ? parsed.data : fail("invalid_output");
}
