import { IntakeError } from "./errors";
import { INTAKE_MAX_OUTPUT_TOKENS } from "./budget";
import { llmOutputJsonSchema } from "./llm-output";
import type { ChatMessage } from "./prompt";

export type IntakeLlmConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
  responseFormat: "json_schema" | "json_object";
  inputPer1M: number;
  outputPer1M: number;
};

export type IntakeLlmResult = {
  content: string;
  usage: { inputTokens: number; outputTokens: number } | null;
};

export const INTAKE_TIMEOUT_MS = 10_000;

type Fetch = typeof fetch;

function responseFormat(config: IntakeLlmConfig): Record<string, unknown> {
  return config.responseFormat === "json_schema"
    ? {
        type: "json_schema",
        json_schema: {
          name: "workload_intake",
          strict: true,
          schema: llmOutputJsonSchema(),
        },
      }
    : { type: "json_object" };
}

function readUsage(body: unknown): IntakeLlmResult["usage"] {
  const usage = (body as { usage?: Record<string, unknown> }).usage;
  const input = Number(usage?.prompt_tokens);
  const output = Number(usage?.completion_tokens);
  return Number.isFinite(input) && Number.isFinite(output)
    ? { inputTokens: input, outputTokens: output }
    : null;
}

/**
 * One chat-completions call: temperature 0, capped output, a hard timeout and
 * no retries, because a retry would spend again. Provider error bodies are
 * never returned, so nothing from the provider reaches the browser.
 */
export async function callIntakeModel(
  messages: readonly ChatMessage[],
  config: IntakeLlmConfig,
  fetchImpl: Fetch = fetch,
): Promise<IntakeLlmResult> {
  let response: Response;
  try {
    response = await fetchImpl(
      `${config.baseUrl.replace(/\/+$/, "")}/chat/completions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: config.model,
          messages,
          temperature: 0,
          // GPT-6 Luna accepts temperature only with reasoning switched off.
          ...(config.model.startsWith("gpt-6-luna") && {
            reasoning_effort: "none",
          }),
          max_completion_tokens: INTAKE_MAX_OUTPUT_TOKENS,
          response_format: responseFormat(config),
        }),
        signal: AbortSignal.timeout(INTAKE_TIMEOUT_MS),
        cache: "no-store",
      },
    );
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    throw new IntakeError(
      name === "TimeoutError" || name === "AbortError"
        ? "timeout"
        : "upstream_error",
    );
  }

  if (!response.ok) throw new IntakeError("upstream_error");

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new IntakeError("upstream_error");
  }

  const choice = (
    body as {
      choices?: Array<{
        finish_reason?: unknown;
        message?: { content?: unknown };
      }>;
    }
  ).choices?.[0];
  const content = choice?.message?.content;
  // A reply cut off by the token cap is incomplete JSON, so treat it as unusable.
  if (typeof content !== "string" || choice?.finish_reason === "length") {
    throw new IntakeError("invalid_output");
  }
  return { content, usage: readUsage(body) };
}