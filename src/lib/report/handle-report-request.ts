import { MODEL_CATALOG, getProductionModels } from "@/data/models";
import {
  CreateReportRequestSchema,
  type ReportResult,
} from "@/lib/schemas/report";
import { buildReport } from "./build-report";

/** Generous for 10 workload lines, small enough to reject junk early. */
export const MAX_REPORT_BODY_BYTES = 32 * 1024;

export type ReportErrorCode =
  | "payload_too_large"
  | "invalid_json"
  | "invalid_workload"
  | "unknown_model";

export type ReportErrorBody = {
  error: { code: ReportErrorCode; message: string; issues?: string[] };
};

type ReportOutcome =
  | { ok: true; report: ReportResult }
  | { ok: false; status: 400 | 413 | 422; body: ReportErrorBody };

function fail(
  status: 400 | 413 | 422,
  code: ReportErrorCode,
  message: string,
  issues?: string[],
): ReportOutcome {
  return { ok: false, status, body: { error: { code, message, issues } } };
}

async function readBody(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_REPORT_BODY_BYTES) {
    return null;
  }
  const text = await request.text();
  return new TextEncoder().encode(text).length > MAX_REPORT_BODY_BYTES
    ? null
    : text;
}

/**
 * Validates a workload and recomputes the report on the server, so the client
 * can never supply its own totals.
 */
export async function createReportOutcome(
  request: Request,
): Promise<ReportOutcome> {
  const text = await readBody(request);
  if (text === null) {
    return fail(413, "payload_too_large", "Request body is too large.");
  }

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return fail(400, "invalid_json", "Request body must be valid JSON.");
  }

  const parsed = CreateReportRequestSchema.safeParse(json);
  if (!parsed.success) {
    return fail(
      422,
      "invalid_workload",
      "The workload has invalid values.",
      parsed.error.issues.map((issue) => issue.message),
    );
  }

  const pricedIds = new Set(
    getProductionModels(MODEL_CATALOG).map((model) => model.id),
  );
  const unknown = parsed.data.lines
    .filter((line) => !pricedIds.has(line.currentModelId))
    .map((line) => line.name);
  if (unknown.length > 0) {
    return fail(
      422,
      "unknown_model",
      "Choose a model with verified pricing for each workload.",
      unknown.map((name) => `${name}: model is not in the verified price book`),
    );
  }

  return { ok: true, report: buildReport(parsed.data) };
}

export async function handleReportRequest(request: Request): Promise<Response> {
  const outcome = await createReportOutcome(request);
  return outcome.ok
    ? Response.json(outcome.report, {
        headers: { "Cache-Control": "no-store" },
      })
    : Response.json(outcome.body, {
        status: outcome.status,
        headers: { "Cache-Control": "no-store" },
      });
}
