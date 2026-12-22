import { afterEach, describe, expect, it, vi } from "vitest";

const ORIGINAL_ENV = { ...process.env };

function setMinimalServerEnv(overrides: Record<string, string | undefined> = {}) {
  process.env = {
    ...ORIGINAL_ENV,
    NODE_ENV: "test",
    DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/tokentrim",
    AI_INTAKE_ENABLED: "true",
    INTAKE_MODEL: "gpt-4o-mini",
    INTAKE_API_KEY: "test-key",
    DAILY_LLM_BUDGET_USD: "1.50",
    EMAIL_MODE: "dev_noop",
    SKIP_ENV_VALIDATION: "0",
    ...overrides,
  };
}

describe("env validation", () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.resetModules();
  });

  it("loads client env with default site URL when unset", async () => {
    process.env = { ...ORIGINAL_ENV, NEXT_PUBLIC_SITE_URL: undefined };
    vi.resetModules();
    const { envClient } = await import("@/lib/env.client");
    expect(envClient.NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");
  });

  it("clamps DAILY_LLM_BUDGET_USD to at most 3.00", async () => {
    setMinimalServerEnv({ DAILY_LLM_BUDGET_USD: "12.50" });
    vi.resetModules();
    const { envServer } = await import("@/lib/env.server");
    expect(envServer.DAILY_LLM_BUDGET_USD).toBe(3.0);
  });

  it("skips validation when SKIP_ENV_VALIDATION=1", async () => {
    process.env = {
      ...ORIGINAL_ENV,
      NODE_ENV: "test",
      DATABASE_URL: undefined,
      INTAKE_API_KEY: undefined,
      SKIP_ENV_VALIDATION: "1",
    };
    vi.resetModules();
    const { envServer } = await import("@/lib/env.server");
    expect(envServer.DAILY_LLM_BUDGET_USD).toBe(1.5);
  });

  it("throws when required server env vars are missing", async () => {
    setMinimalServerEnv({ DATABASE_URL: "", INTAKE_API_KEY: "" });
    vi.resetModules();
    await expect(import("@/lib/env.server")).rejects.toThrow(
      /Invalid server environment variables/,
    );
  });

  it("treats blank intake prices as unset, so intake stays off", async () => {
    setMinimalServerEnv({ INTAKE_INPUT_PER_1M: "", INTAKE_OUTPUT_PER_1M: "" });
    vi.resetModules();
    const { envServer } = await import("@/lib/env.server");
    expect(envServer.INTAKE_INPUT_PER_1M).toBeUndefined();
    expect(envServer.INTAKE_OUTPUT_PER_1M).toBeUndefined();
  });

  it("reads intake prices and refuses a non-https LLM URL in production", async () => {
    setMinimalServerEnv({ INTAKE_INPUT_PER_1M: "0.2", INTAKE_OUTPUT_PER_1M: "1" });
    vi.resetModules();
    const { envServer } = await import("@/lib/env.server");
    expect(envServer.INTAKE_INPUT_PER_1M).toBe(0.2);
    expect(envServer.INTAKE_OUTPUT_PER_1M).toBe(1);

    setMinimalServerEnv({
      NODE_ENV: "production",
      INTAKE_BASE_URL: "http://insecure.example.test/v1",
      UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "t",
    });
    vi.resetModules();
    await expect(import("@/lib/env.server")).rejects.toThrow(/INTAKE_BASE_URL/);
  });
});
