import type { IntakeLlmConfig } from "./llm-client";

type IntakeEnv = {
  AI_INTAKE_ENABLED: boolean;
  INTAKE_BASE_URL: string;
  INTAKE_MODEL: string;
  INTAKE_API_KEY: string;
  INTAKE_RESPONSE_FORMAT: "json_schema" | "json_object";
  INTAKE_INPUT_PER_1M?: number;
  INTAKE_OUTPUT_PER_1M?: number;
};

/**
 * Returns null (intake off) unless intake is enabled AND the model's prices
 * are set. Without prices the worst-case cost of a call is unknown, so the
 * daily spend cap could not be enforced.
 */
export function intakeConfigFromEnv(env: IntakeEnv): IntakeLlmConfig | null {
  if (!env.AI_INTAKE_ENABLED) return null;
  if (!env.INTAKE_INPUT_PER_1M || !env.INTAKE_OUTPUT_PER_1M) return null;
  return {
    baseUrl: env.INTAKE_BASE_URL,
    apiKey: env.INTAKE_API_KEY,
    model: env.INTAKE_MODEL,
    responseFormat: env.INTAKE_RESPONSE_FORMAT,
    inputPer1M: env.INTAKE_INPUT_PER_1M,
    outputPer1M: env.INTAKE_OUTPUT_PER_1M,
  };
}
