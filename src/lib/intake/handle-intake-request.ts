import { MODEL_CATALOG, getProductionModels } from "@/data/models";
import { clientIp } from "@/lib/guards/client-ip";
import type { GuardStore } from "@/lib/guards/guard-store";
import {
  IntakeRequestSchema,
  MAX_INTAKE_CHARS,
  type IntakeErrorCode,
  type IntakeSuccessResponse,
} from "@/lib/schemas/intake";
import {
  costMicros,
  dailySpendKey,
  usdToMicros,
  worstCaseMicros,
} from "./budget";
import { convertIntakeOutput } from "./convert";
import {
  INTAKE_ERROR_MESSAGES,
  INTAKE_ERROR_STATUS,
  IntakeError,
} from "./errors";
import { callIntakeModel, type IntakeLlmConfig } from "./llm-client";
import { LlmIntakeOutputSchema } from "./llm-output";
import { buildIntakeMessages } from "./prompt";

export const MAX_INTAKE_BODY_BYTES = 8 * 1024;
/** Per-IP limits: a short burst window and a daily ceiling. */
export const INTAKE_RATE_LIMITS = {
  burst: { limit: 6, windowSeconds: 10 * 60 },
  daily: { limit: 20, windowSeconds: 24 * 60 * 60 },
} as const;
const SPEND_TTL_SECONDS = 48 * 60 * 60;

export type IntakeDeps = {
  /** Null means intake is off or not fully configured. */
  config: IntakeLlmConfig | null;
  store: GuardStore;
  dailyBudgetUsd: number;
  fetchImpl?: typeof fetch;
  now?: () => Date;
};

function failure(code: IntakeErrorCode, extraHeaders: HeadersInit = {}): Response {
  return Response.json(
    { fallback: "manual", code, reason: INTAKE_ERROR_MESSAGES[code] },
    {
      status: INTAKE_ERROR_STATUS[code],
      headers: { "Cache-Control": "no-store", ...extraHeaders },
    },
  );
}

async function readBody(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_INTAKE_BODY_BYTES) return null;
  const text = await request.text();
  return new TextEncoder().encode(text).length > MAX_INTAKE_BODY_BYTES
    ? null
    : text;
}

async function parseDescription(request: Request): Promise<string> {
  const text = await readBody(request);
  if (text === null) throw new IntakeError("too_long");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new IntakeError("bad_request");
  }
  const parsed = IntakeRequestSchema.safeParse(json);
  if (parsed.success) return parsed.data.description;
  const tooLong =
    typeof (json as { description?: unknown })?.description === "string" &&
    (json as { description: string }).description.trim().length > MAX_INTAKE_CHARS;
  throw new IntakeError(tooLong ? "too_long" : "bad_request");
}

/**
 * Guards run cheapest first and always before any money is spent:
 * enabled, size and shape, per-IP limits, then an atomic reservation of the
 * call's worst-case cost against the daily cap. If the guard store is down the
 * request is refused, because an unguarded LLM call is the one thing that
 * must not happen.
 */
async function runIntake(
  request: Request,
  deps: IntakeDeps,
): Promise<IntakeSuccessResponse> {
  const { config, store } = deps;
  if (!config) throw new IntakeError("disabled");

  const description = await parseDescription(request);
  const now = (deps.now ?? (() => new Date()))();
  const messages = buildIntakeMessages(description);
  const price = {
    inputPer1M: config.inputPer1M,
    outputPer1M: config.outputPer1M,
  };
  const spendKey = dailySpendKey(now);
  const reserved = worstCaseMicros(messages, price);

  try {
    const ip = clientIp(request.headers);
    const burst = await store.hit(
      `intake:rl:burst:${ip}`,
      INTAKE_RATE_LIMITS.burst.limit,
      INTAKE_RATE_LIMITS.burst.windowSeconds,
    );
    const daily = burst.allowed
      ? await store.hit(
          `intake:rl:daily:${ip}`,
          INTAKE_RATE_LIMITS.daily.limit,
          INTAKE_RATE_LIMITS.daily.windowSeconds,
        )
      : burst;
    if (!burst.allowed || !daily.allowed) throw new IntakeError("rate_limited");

    const granted = await store.reserveSpend(
      spendKey,
      reserved,
      usdToMicros(deps.dailyBudgetUsd),
      SPEND_TTL_SECONDS,
    );
    if (!granted) throw new IntakeError("budget_exhausted");
  } catch (error) {
    if (error instanceof IntakeError) throw error;
    throw new IntakeError("disabled");
  }

  const result = await callIntakeModel(messages, config, deps.fetchImpl);

  // Settle the reservation down to what was actually used. If the provider
  // did not report usage, the full reservation stays, which is the safe side.
  if (result.usage) {
    const actual = costMicros(
      result.usage.inputTokens,
      result.usage.outputTokens,
      price,
    );
    await store.adjustSpend(spendKey, actual - reserved).catch(() => undefined);
  }

  let json: unknown;
  try {
    json = JSON.parse(result.content);
  } catch {
    throw new IntakeError("invalid_output");
  }
  const output = LlmIntakeOutputSchema.safeParse(json);
  if (!output.success) throw new IntakeError("invalid_output");

  return convertIntakeOutput(output.data, getProductionModels(MODEL_CATALOG));
}

export async function handleIntakeRequest(
  request: Request,
  deps: IntakeDeps,
): Promise<Response> {
  const started = Date.now();
  try {
    const response = await runIntake(request, deps);
    console.info(JSON.stringify({ event: "intake", ok: true, ms: Date.now() - started }));
    return Response.json(response, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const code: IntakeErrorCode =
      error instanceof IntakeError ? error.code : "upstream_error";
    // Log the code only. Never log the description or provider responses.
    console.warn(JSON.stringify({ event: "intake", ok: false, code, ms: Date.now() - started }));
    return failure(
      code,
      code === "rate_limited"
        ? { "Retry-After": String(INTAKE_RATE_LIMITS.burst.windowSeconds) }
        : {},
    );
  }
}
