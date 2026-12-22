import "server-only";
import { z } from "zod";

const MAX_DAILY_LLM_BUDGET_USD = 3.0;

/** Treats an empty env string as "not set" before coercing to a number. */
const optionalPositiveNumber = z.preprocess(
  (value) => (value === "" || value === undefined ? undefined : value),
  z.coerce.number().positive().optional(),
);

const serverEnvSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    AI_INTAKE_ENABLED: z
      .enum(["true", "false"])
      .default("true")
      .transform((value) => value === "true"),
    INTAKE_MODEL: z.string().min(1).default("gpt-4o-mini"),
    INTAKE_API_KEY: z.string().min(1, "INTAKE_API_KEY is required"),
    // OpenAI-compatible chat-completions endpoint for the intake model.
    INTAKE_BASE_URL: z
      .string()
      .url()
      .default("https://api.openai.com/v1"),
    INTAKE_RESPONSE_FORMAT: z
      .enum(["json_schema", "json_object"])
      .default("json_schema"),
    // USD per 1M tokens for the intake model, from the provider's official
    // pricing page. Without both, intake stays off: spend cannot be bounded.
    INTAKE_INPUT_PER_1M: optionalPositiveNumber,
    INTAKE_OUTPUT_PER_1M: optionalPositiveNumber,
    DAILY_LLM_BUDGET_USD: z.coerce
      .number()
      .positive("DAILY_LLM_BUDGET_USD must be positive")
      .default(1.5)
      .transform((value) => Math.min(value, MAX_DAILY_LLM_BUDGET_USD)),
    UPSTASH_REDIS_REST_URL: z.string().url().optional().or(z.literal("")),
    UPSTASH_REDIS_REST_TOKEN: z.string().optional().or(z.literal("")),
    EMAIL_MODE: z
      .enum(["dev_noop", "test", "verified"])
      .default("dev_noop"),
    RESEND_API_KEY: z.string().optional().or(z.literal("")),
    RESEND_FROM_EMAIL: z.string().optional().or(z.literal("")),
    RESEND_TEST_RECIPIENT: z.string().email().optional().or(z.literal("")),
    CRON_SECRET: z.string().optional().or(z.literal("")),
  })
  .superRefine((env, ctx) => {
    if (
      env.NODE_ENV === "production" &&
      !env.INTAKE_BASE_URL.startsWith("https://")
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["INTAKE_BASE_URL"],
        message: "INTAKE_BASE_URL must use https in production",
      });
    }
    if (env.NODE_ENV === "production") {
      if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["UPSTASH_REDIS_REST_URL"],
          message:
            "UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required in production",
        });
      }
      if (env.EMAIL_MODE !== "dev_noop" && !env.RESEND_API_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["RESEND_API_KEY"],
          message: "RESEND_API_KEY is required when EMAIL_MODE is not dev_noop",
        });
      }
      if (env.EMAIL_MODE !== "dev_noop" && !env.RESEND_FROM_EMAIL) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["RESEND_FROM_EMAIL"],
          message: "RESEND_FROM_EMAIL is required when email delivery is enabled",
        });
      }
      if (env.EMAIL_MODE === "test" && !env.RESEND_TEST_RECIPIENT) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["RESEND_TEST_RECIPIENT"],
          message: "RESEND_TEST_RECIPIENT is required when EMAIL_MODE=test",
        });
      }
      if (env.EMAIL_MODE === "dev_noop") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["EMAIL_MODE"],
          message: "Production email delivery cannot use EMAIL_MODE=dev_noop",
        });
      }
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

const SKIP_FALLBACK: ServerEnv = {
  NODE_ENV:
    process.env.NODE_ENV === "production" || process.env.NODE_ENV === "test"
      ? process.env.NODE_ENV
      : "development",
  DATABASE_URL:
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@localhost:5432/tokentrim",
  AI_INTAKE_ENABLED: process.env.AI_INTAKE_ENABLED !== "false",
  INTAKE_MODEL: process.env.INTAKE_MODEL ?? "gpt-4o-mini",
  INTAKE_API_KEY: process.env.INTAKE_API_KEY ?? "skipped-validation",
  INTAKE_BASE_URL: process.env.INTAKE_BASE_URL ?? "https://api.openai.com/v1",
  INTAKE_RESPONSE_FORMAT:
    process.env.INTAKE_RESPONSE_FORMAT === "json_object"
      ? "json_object"
      : "json_schema",
  INTAKE_INPUT_PER_1M: Number(process.env.INTAKE_INPUT_PER_1M) || undefined,
  INTAKE_OUTPUT_PER_1M: Number(process.env.INTAKE_OUTPUT_PER_1M) || undefined,
  DAILY_LLM_BUDGET_USD: Math.min(
    Number(process.env.DAILY_LLM_BUDGET_USD) || 1.5,
    MAX_DAILY_LLM_BUDGET_USD,
  ),
  UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL ?? "",
  UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN ?? "",
  EMAIL_MODE: "dev_noop",
  RESEND_API_KEY: process.env.RESEND_API_KEY ?? "",
  RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL ?? "",
  RESEND_TEST_RECIPIENT: process.env.RESEND_TEST_RECIPIENT ?? "",
  CRON_SECRET: process.env.CRON_SECRET ?? "",
};

function loadServerEnv(): ServerEnv {
  if (process.env.SKIP_ENV_VALIDATION === "1") {
    return SKIP_FALLBACK;
  }

  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      `Invalid server environment variables: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`,
    );
  }
  return parsed.data;
}

export const envServer: ServerEnv = loadServerEnv();
