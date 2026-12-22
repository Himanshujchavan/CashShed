import { MODEL_CATALOG, getProductionModels } from "@/data/models";
import { clientIp } from "@/lib/guards/client-ip";
import type { GuardStore } from "@/lib/guards/guard-store";
import {
  CreateReportRequestSchema,
  type ReportResult,
} from "@/lib/schemas/report";
import type { WorkloadInput } from "@/lib/schemas/workload";
import { buildReport } from "./build-report";

/** Generous for 10 workload lines, small enough to reject junk early. */
export const MAX_REPORT_BODY_BYTES = 32 * 1024;

/** Generous for real use; it only stops scripted hammering. */
export const REPORT_RATE_LIMIT = { limit: 60, windowSeconds: 10 * 60 } as const;

export type ReportErrorCode =
  | "rate_limited"
  | "payload_too_large"
  | "invalid_json"
  | "invalid_workload"
  | "unknown_model"
  | "storage_unavailable";

export type ReportErrorBody = {
  error: { code: ReportErrorCode; message: string; issues?: string[] };
};

type SavedReport = { id: string; slug: string };

type ReportOutcome =
  | { ok: true; input: WorkloadInput; report: ReportResult }
  | { ok: false; status: 400 | 413 | 422 | 429; body: ReportErrorBody };

function fail(
  status: 400 | 413 | 422 | 429,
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

export type ReportDeps = {
  store?: GuardStore;
  persistReport?: (
    input: WorkloadInput,
    report: ReportResult,
  ) => Promise<SavedReport>;
};

/**
 * This endpoint is deterministic and costs nothing, so if the limiter itself
 * is down it fails open rather than blocking people from their report.
 */
async function withinRateLimit(
  request: Request,
  store: GuardStore,
): Promise<boolean> {
  try {
    const result = await store.hit(
      `report:rl:${clientIp(request.headers)}`,
      REPORT_RATE_LIMIT.limit,
      REPORT_RATE_LIMIT.windowSeconds,
    );
    return result.allowed;
  } catch {
    return true;
  }
}

/**
 * Validates a workload and recomputes the report on the server, so the client
 * can never supply its own totals.
 */
export async function createReportOutcome(
  request: Request,
  deps: ReportDeps = {},
): Promise<ReportOutcome> {
  if (deps.store && !(await withinRateLimit(request, deps.store))) {
    return fail(
      429,
      "rate_limited",
      "Too many reports from this connection. Wait a few minutes and try again.",
    );
  }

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

  return {
    ok: true,
    input: parsed.data,
    report: buildReport(parsed.data),
  };
}

export async function handleReportRequest(
  request: Request,
  deps: ReportDeps = {},
): Promise<Response> {
  const outcome = await createReportOutcome(request, deps);
  if (!outcome.ok) {
    return Response.json(outcome.body, {
        status: outcome.status,
        headers: {
          "Cache-Control": "no-store",
          ...(outcome.status === 429
            ? { "Retry-After": String(REPORT_RATE_LIMIT.windowSeconds) }
            : {}),
        },
      });
  }

  if (!deps.persistReport) {
      return Response.json(outcome.report, {
        headers: { "Cache-Control": "no-store" },
      });
  }

  try {
      const saved = await deps.persistReport(outcome.input, outcome.report);
      return Response.json(
        { report: outcome.report, slug: saved.slug },
        { headers: { "Cache-Control": "no-store" } },
      );
  } catch {
      console.error(JSON.stringify({ event: "report_persist", ok: false }));
      return Response.json(
        {
          error: {
            code: "storage_unavailable",
            message: "The report could not be saved. Try again in a moment.",
          },
        },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
  }
}
