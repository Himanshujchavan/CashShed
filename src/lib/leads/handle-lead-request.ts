import { clientIp } from "@/lib/guards/client-ip";
import type { GuardStore } from "@/lib/guards/guard-store";
import {
  CreateLeadRequestSchema,
  type CreateLeadRequest,
} from "@/lib/schemas/lead";
import type { ReportResult } from "@/lib/schemas/report";

export const MAX_LEAD_BODY_BYTES = 8 * 1024;
export const LEAD_RATE_LIMIT = { limit: 5, windowSeconds: 10 * 60 } as const;

type LeadReport = {
  id: string;
  slug: string;
  result: ReportResult;
};

export type LeadDeps = {
  store: GuardStore;
  siteUrl: string;
  getReport: (slug: string) => Promise<LeadReport | null>;
  saveLead: (
    reportId: string,
    lead: Omit<CreateLeadRequest, "reportSlug" | "website">,
  ) => Promise<void>;
  sendEmail: (to: string, reportUrl: string) => Promise<boolean>;
};

function failure(
  status: 400 | 404 | 413 | 429 | 502 | 503,
  code: string,
  message: string,
): Response {
  return Response.json(
    { error: { code, message } },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        ...(status === 429
          ? { "Retry-After": String(LEAD_RATE_LIMIT.windowSeconds) }
          : {}),
      },
    },
  );
}

async function readBody(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_LEAD_BODY_BYTES) return null;
  const text = await request.text();
  return new TextEncoder().encode(text).length > MAX_LEAD_BODY_BYTES
    ? null
    : text;
}

async function checkLimit(
  request: Request,
  store: GuardStore,
): Promise<"allowed" | "limited" | "unavailable"> {
  try {
    const result = await store.hit(
      `lead:rl:${clientIp(request.headers)}`,
      LEAD_RATE_LIMIT.limit,
      LEAD_RATE_LIMIT.windowSeconds,
    );
    return result.allowed ? "allowed" : "limited";
  } catch {
    return "unavailable";
  }
}

export async function handleLeadRequest(
  request: Request,
  deps: LeadDeps,
): Promise<Response> {
  const limit = await checkLimit(request, deps.store);
  if (limit === "unavailable") {
    console.error(JSON.stringify({ event: "lead_rate_limit", ok: false }));
    return failure(
      503,
      "guard_unavailable",
      "We could not verify this request. Try again in a moment.",
    );
  }
  if (limit === "limited") {
    return failure(
      429,
      "rate_limited",
      "Too many requests. Wait a few minutes and try again.",
    );
  }

  const text = await readBody(request);
  if (text === null) {
    return failure(413, "payload_too_large", "Request body is too large.");
  }

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return failure(400, "invalid_json", "Request body must be valid JSON.");
  }

  const parsed = CreateLeadRequestSchema.safeParse(json);
  if (!parsed.success) {
    return failure(400, "invalid_lead", "Check the contact details and try again.");
  }
  if (parsed.data.website) {
    return failure(400, "invalid_lead", "Check the contact details and try again.");
  }

  let report: LeadReport | null;
  try {
    report = await deps.getReport(parsed.data.reportSlug);
  } catch {
    console.error(JSON.stringify({ event: "lead_report_lookup", ok: false }));
    return failure(503, "storage_unavailable", "We could not save your request. Try again.");
  }
  if (!report) {
    return failure(404, "report_not_found", "This report link is no longer available.");
  }

  const lead: Omit<CreateLeadRequest, "reportSlug" | "website"> = {
    email: parsed.data.email,
    companyName: parsed.data.companyName,
    role: parsed.data.role,
    spendBand: parsed.data.spendBand,
    requestCall:
      parsed.data.requestCall && report.result.status === "high_savings",
    priceAlertOptIn: parsed.data.priceAlertOptIn,
  };
  try {
    await deps.saveLead(report.id, lead);
  } catch {
    console.error(JSON.stringify({ event: "lead_persist", ok: false }));
    return failure(503, "storage_unavailable", "We could not save your request. Try again.");
  }

  const reportUrl = `${deps.siteUrl.replace(/\/$/, "")}/reports/${report.slug}`;
  let emailSent: boolean;
  try {
    emailSent = await deps.sendEmail(lead.email, reportUrl);
  } catch {
    console.error(JSON.stringify({ event: "lead_email", ok: false }));
    return failure(
      502,
      "email_delivery_failed",
      "Your request was saved, but we could not send the email. Keep your report link open.",
    );
  }

  return Response.json(
    { emailSent },
    { headers: { "Cache-Control": "no-store" } },
  );
}
