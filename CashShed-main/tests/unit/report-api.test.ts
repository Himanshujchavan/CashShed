import { describe, expect, it } from "vitest";
import {
  MAX_REPORT_BODY_BYTES,
  handleReportRequest,
} from "@/lib/report/handle-report-request";
import { ReportResultSchema } from "@/lib/schemas/report";

const validLine = {
  id: "line-1",
  name: "Support bot",
  taskType: "chat",
  currentModelId: "gpt-6.2-sol",
  requestsPerMonth: 40_000,
  avgInputTokens: 3_500,
  avgOutputTokens: 350,
  sharedPrefixTokens: 2_500,
  deferrable24hShare: 0,
  qualityRequirement: "good_enough",
};

function post(body: unknown, init: RequestInit = {}): Promise<Response> {
  return handleReportRequest(
    new Request("http://localhost/api/report", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      ...init,
    }),
  );
}

describe("POST /api/report", () => {
  it("returns a schema-valid report for a valid workload", async () => {
    const response = await post({ lines: [validLine] });
    expect(response.status).toBe(200);
    const parsed = ReportResultSchema.safeParse(await response.json());
    expect(parsed.success).toBe(true);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("recomputes totals on the server and ignores client-sent figures", async () => {
    const response = await post({
      lines: [validLine],
      annualSavingsUsd: 999_999_999,
      baselineMonthlyUsd: 1,
    });
    const report = ReportResultSchema.parse(await response.json());
    expect(report.annualSavingsUsd).not.toBe(999_999_999);
    expect(report.baselineMonthlyUsd).toBeGreaterThan(1);
  });

  it("rejects malformed JSON with 400", async () => {
    const response = await post("{not json");
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("invalid_json");
  });

  it("rejects an invalid workload with 422 and readable issues", async () => {
    const response = await post({
      lines: [{ ...validLine, requestsPerMonth: -5 }],
    });
    expect(response.status).toBe(422);
    const { error } = await response.json();
    expect(error.code).toBe("invalid_workload");
    expect(error.issues.length).toBeGreaterThan(0);
  });

  it("rejects a model that is not in the verified price book", async () => {
    const response = await post({
      lines: [{ ...validLine, currentModelId: "groq-llama-unpriced" }],
    });
    expect(response.status).toBe(422);
    expect((await response.json()).error.code).toBe("unknown_model");
  });

  it("rejects oversized bodies with 413 before parsing", async () => {
    const response = await post("x".repeat(MAX_REPORT_BODY_BYTES + 1));
    expect(response.status).toBe(413);
    expect((await response.json()).error.code).toBe("payload_too_large");
  });
});
