import {
  CreateReportResponseSchema,
  type CreateReportResponse,
} from "@/lib/schemas/report";
import type { WorkloadInput } from "@/lib/schemas/workload";

const REQUEST_TIMEOUT_MS = 15_000;

export class ReportRequestError extends Error {
  constructor(
    message: string,
    readonly details: readonly string[] = [],
  ) {
    super(message);
    this.name = "ReportRequestError";
  }
}

async function readErrorBody(
  response: Response,
): Promise<{ message: string; details: string[] }> {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null && "error" in body) {
      const error = (body as { error: { message?: unknown; issues?: unknown } })
        .error;
      return {
        message:
          typeof error.message === "string"
            ? error.message
            : "The report could not be created.",
        details: Array.isArray(error.issues)
          ? error.issues.filter(
              (issue): issue is string => typeof issue === "string",
            )
          : [],
      };
    }
  } catch {
    // Fall through to the generic message.
  }
  return { message: "The report could not be created.", details: [] };
}

/** Asks the server to price a workload and validates what comes back. */
export async function requestReport(
  workload: WorkloadInput,
  signal?: AbortSignal,
): Promise<CreateReportResponse> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch("/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(workload),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ReportRequestError(
      timeout.aborted
        ? "The calculation took too long. Try again."
        : "Could not reach the server. Check your connection and try again.",
    );
  }

  if (!response.ok) {
    const { message, details } = await readErrorBody(response);
    throw new ReportRequestError(message, details);
  }

  const parsed = CreateReportResponseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new ReportRequestError(
      "The server returned an unexpected report. Try again.",
    );
  }
  return parsed.data;
}
