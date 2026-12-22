import { describe, expect, it } from "vitest";
import { MemoryGuardStore } from "@/lib/guards/memory-store";
import {
  handleLeadRequest,
  LEAD_RATE_LIMIT,
  MAX_LEAD_BODY_BYTES,
} from "@/lib/leads/handle-lead-request";
import {
  ReportEmailError,
  sendReportEmail,
} from "@/lib/leads/send-report-email";
import { buildReport } from "@/lib/report/build-report";
import type { ReportResult } from "@/lib/schemas/report";

const baseReport = buildReport({
  lines: [
    {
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
    },
  ],
});

function request(body: unknown, ip = "203.0.113.4"): Request {
  return new Request("http://localhost/api/leads", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function leadRequest(overrides: Record<string, unknown> = {}) {
  return {
    email: "person@example.com",
    reportSlug: "abcdefghijklmnop",
    requestCall: false,
    priceAlertOptIn: false,
    ...overrides,
  };
}

function dependencies(options: {
  report?: ReportResult | null;
  hit?: () => Promise<{ allowed: boolean; count: number }>;
  saveLead?: (reportId: string, lead: Record<string, unknown>) => Promise<void>;
  sendEmail?: (to: string, url: string) => Promise<boolean>;
} = {}) {
  const saved: Array<{ reportId: string; lead: Record<string, unknown> }> = [];
  const emails: Array<{ to: string; url: string }> = [];
  const report = options.report === undefined ? baseReport : options.report;
  return {
    saved,
    emails,
    deps: {
      store: {
        hit: options.hit ?? (async () => ({ allowed: true, count: 1 })),
        reserveSpend: async () => true,
        adjustSpend: async () => {},
      },
      siteUrl: "https://tokentrim.example",
      getReport: async (slug: string) =>
        report
          ? { id: "2ebd5eb1-21dd-4265-bfe1-c83e0d1a9500", slug, result: report }
          : null,
      saveLead: async (reportId: string, lead: Record<string, unknown>) => {
        saved.push({ reportId, lead });
        await options.saveLead?.(reportId, lead);
      },
      sendEmail: async (to: string, url: string) => {
        emails.push({ to, url });
        return options.sendEmail ? options.sendEmail(to, url) : true;
      },
    },
  };
}

describe("POST /api/leads", () => {
  it("saves a lead and emails a PII-free public report link", async () => {
    const setup = dependencies();
    const response = await handleLeadRequest(
      request(
        leadRequest({
          companyName: "Example Co",
          role: "Engineer",
          spendBand: "2500_10000",
          priceAlertOptIn: true,
        }),
      ),
      setup.deps,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ emailSent: true });
    expect(setup.saved[0]?.lead).toMatchObject({
      email: "person@example.com",
      companyName: "Example Co",
      role: "Engineer",
      spendBand: "2500_10000",
    });
    expect(setup.emails).toEqual([
      {
        to: "person@example.com",
        url: "https://tokentrim.example/reports/abcdefghijklmnop",
      },
    ]);
  });

  it("records call requests only for a high-savings report", async () => {
    const high = dependencies({
      report: { ...baseReport, status: "high_savings" },
    });
    await handleLeadRequest(
      request(leadRequest({ requestCall: true })),
      high.deps,
    );
    expect(high.saved[0]?.lead.requestCall).toBe(true);

    const balanced = dependencies();
    await handleLeadRequest(
      request(leadRequest({ requestCall: true })),
      balanced.deps,
    );
    expect(balanced.saved[0]?.lead.requestCall).toBe(false);
  });

  it("does not save or email when the report slug is unknown", async () => {
    const setup = dependencies({ report: null });
    const response = await handleLeadRequest(
      request(leadRequest()),
      setup.deps,
    );
    expect(response.status).toBe(404);
    expect(setup.saved).toHaveLength(0);
    expect(setup.emails).toHaveLength(0);
  });

  it("rejects malformed, oversized, and honeypot submissions", async () => {
    const setup = dependencies();
    expect(
      (await handleLeadRequest(request("{bad"), setup.deps)).status,
    ).toBe(400);
    expect(
      (
        await handleLeadRequest(
          request("x".repeat(MAX_LEAD_BODY_BYTES + 1)),
          setup.deps,
        )
      ).status,
    ).toBe(413);
    expect(
      (
        await handleLeadRequest(
          request(leadRequest({ website: "bot-filled" })),
          setup.deps,
        )
      ).status,
    ).toBe(400);
    expect(setup.saved).toHaveLength(0);
  });

  it("rate-limits lead submissions by IP", async () => {
    let count = 0;
    const setup = dependencies({
      hit: async () => {
        count += 1;
        return {
          allowed: count <= LEAD_RATE_LIMIT.limit,
          count,
        };
      },
    });
    for (let attempt = 0; attempt < LEAD_RATE_LIMIT.limit; attempt += 1) {
      expect(
        (await handleLeadRequest(request(leadRequest()), setup.deps)).status,
      ).toBe(200);
    }
    const limited = await handleLeadRequest(request(leadRequest()), setup.deps);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("600");
  });

  it("fails closed if the rate-limit store is unavailable", async () => {
    const setup = dependencies({
      hit: async () => {
        throw new Error("redis down");
      },
    });
    const response = await handleLeadRequest(request(leadRequest()), setup.deps);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("guard_unavailable");
    expect(setup.saved).toHaveLength(0);
  });

  it("reports email delivery failure after the lead is saved", async () => {
    const setup = dependencies({
      sendEmail: async () => {
        throw new ReportEmailError();
      },
    });
    const response = await handleLeadRequest(
      request(leadRequest()),
      setup.deps,
    );
    expect(response.status).toBe(502);
    expect((await response.json()).error.code).toBe("email_delivery_failed");
    expect(setup.saved).toHaveLength(1);
  });
});

describe("Resend report email", () => {
  it("does not call an external service in dev_noop mode", async () => {
    let called = false;
    const sent = await sendReportEmail(
      "person@example.com",
      "https://tokentrim.example/reports/abcdefghijklmnop",
      {
        mode: "dev_noop",
        apiKey: "",
        fromEmail: "",
        testRecipient: "",
      },
      (async () => {
        called = true;
        return new Response();
      }) as typeof fetch,
    );
    expect(sent).toBe(false);
    expect(called).toBe(false);
  });

  it("uses the configured test recipient and sends the share URL", async () => {
    let sentBody: Record<string, unknown> | null = null;
    const sent = await sendReportEmail(
      "person@example.com",
      "https://tokentrim.example/reports/abcdefghijklmnop",
      {
        mode: "test",
        apiKey: "test-key",
        fromEmail: "TokenTrim <reports@example.com>",
        testRecipient: "test@example.com",
      },
      (async (_url: string | URL | Request, init?: RequestInit) => {
        sentBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(null, { status: 200 });
      }) as typeof fetch,
    );
    expect(sent).toBe(true);
    expect(sentBody).toMatchObject({
      to: ["test@example.com"],
      text: expect.stringContaining("/reports/abcdefghijklmnop"),
    });
  });

  it("raises an explicit error on a provider failure", async () => {
    await expect(
      sendReportEmail(
        "person@example.com",
        "https://tokentrim.example/reports/abcdefghijklmnop",
        {
          mode: "verified",
          apiKey: "test-key",
          fromEmail: "TokenTrim <reports@example.com>",
          testRecipient: "",
        },
        (async () => new Response("secret", { status: 429 })) as typeof fetch,
      ),
    ).rejects.toBeInstanceOf(ReportEmailError);
  });
});
