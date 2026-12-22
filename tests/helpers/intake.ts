import { MODEL_CATALOG, getProductionModels } from "@/data/models";
import type { IntakeLlmConfig } from "@/lib/intake/llm-client";
import type { LlmIntakeOutput } from "@/lib/intake/llm-output";

export const catalog = getProductionModels(MODEL_CATALOG);

export const llmConfig: IntakeLlmConfig = {
  baseUrl: "https://llm.example.test/v1",
  apiKey: "sk-test-secret-key",
  model: "test-model",
  responseFormat: "json_schema",
  inputPer1M: 0.2,
  outputPer1M: 1,
};

export function workload(
  overrides: Partial<LlmIntakeOutput["workloads"][number]> = {},
): LlmIntakeOutput["workloads"][number] {
  return {
    name: "Support bot",
    task_type: "chat",
    model_name: "GPT-4",
    requests_per_month: 40_000,
    avg_input_tokens: 3_000,
    avg_output_tokens: 300,
    shared_prefix_tokens: 2_000,
    deferrable_percent: 0,
    quality_requirement: "good_enough",
    inferred_fields: ["avgInputTokens", "avgOutputTokens", "sharedPrefixTokens"],
    ...overrides,
  };
}

/** The brief's example: a support bot plus a nightly tagging job. */
export const briefExampleOutput: LlmIntakeOutput = {
  workloads: [
    workload(),
    workload({
      name: "Ticket tagging",
      task_type: "classification",
      requests_per_month: 200_000,
      avg_input_tokens: 500,
      avg_output_tokens: 30,
      shared_prefix_tokens: 0,
      deferrable_percent: 100,
      quality_requirement: "cheapest_that_works",
      inferred_fields: ["avgInputTokens", "avgOutputTokens"],
    }),
  ],
  assumptions: ["Read '200k tickets' as 200,000 requests per month."],
};

type Usage = { prompt_tokens: number; completion_tokens: number } | null;

/** A fetch stand-in that answers like an OpenAI-compatible provider. */
export function providerFetch(
  content: unknown,
  options: { usage?: Usage; finishReason?: string; status?: number } = {},
): typeof fetch & { calls: Array<{ url: string; init: RequestInit }> } {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const impl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const body = {
      choices: [
        {
          finish_reason: options.finishReason ?? "stop",
          message: {
            content: typeof content === "string" ? content : JSON.stringify(content),
          },
        },
      ],
      ...(options.usage === null
        ? {}
        : { usage: options.usage ?? { prompt_tokens: 900, completion_tokens: 200 } }),
    };
    return new Response(JSON.stringify(body), { status: options.status ?? 200 });
  }) as typeof fetch & { calls: typeof calls };
  impl.calls = calls;
  return impl;
}

export function intakeRequest(
  body: unknown,
  ip = "203.0.113.7",
): Request {
  return new Request("http://localhost/api/intake", {
    method: "POST",
    headers: { "x-forwarded-for": ip, "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}
