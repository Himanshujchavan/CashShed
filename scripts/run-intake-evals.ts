/**
 * Runs evals/intake-cases.json against a REAL model, using the same prompt,
 * client and conversion code as the API route. It spends a few cents, so it is
 * run by hand and is not part of CI.
 *
 *   INTAKE_BASE_URL=... INTAKE_MODEL=... INTAKE_API_KEY=... \
 *   INTAKE_INPUT_PER_1M=... INTAKE_OUTPUT_PER_1M=... npm run eval:intake
 */
import fs from "node:fs";
import path from "node:path";
import { MODEL_CATALOG, getProductionModels } from "../src/data/models";
import { costMicros } from "../src/lib/intake/budget";
import { convertIntakeOutput } from "../src/lib/intake/convert";
import { IntakeError } from "../src/lib/intake/errors";
import {
  EvalFileSchema,
  checkEvalCase,
  type EvalOutcome,
} from "../src/lib/intake/eval-checks";
import { callIntakeModel, type IntakeLlmConfig } from "../src/lib/intake/llm-client";
import { LlmIntakeOutputSchema } from "../src/lib/intake/llm-output";
import { INTAKE_PROMPT_VERSION, buildIntakeMessages } from "../src/lib/intake/prompt";

function configFromEnv(): IntakeLlmConfig {
  const { INTAKE_BASE_URL, INTAKE_MODEL, INTAKE_API_KEY } = process.env;
  const inputPer1M = Number(process.env.INTAKE_INPUT_PER_1M);
  const outputPer1M = Number(process.env.INTAKE_OUTPUT_PER_1M);
  if (!INTAKE_MODEL || !INTAKE_API_KEY || !(inputPer1M > 0) || !(outputPer1M > 0)) {
    console.error(
      "Set INTAKE_MODEL, INTAKE_API_KEY, INTAKE_INPUT_PER_1M and INTAKE_OUTPUT_PER_1M (and INTAKE_BASE_URL if not OpenAI).",
    );
    process.exit(2);
  }
  return {
    baseUrl: INTAKE_BASE_URL ?? "https://api.openai.com/v1",
    apiKey: INTAKE_API_KEY,
    model: INTAKE_MODEL,
    responseFormat:
      process.env.INTAKE_RESPONSE_FORMAT === "json_object" ? "json_object" : "json_schema",
    inputPer1M,
    outputPer1M,
  };
}

async function runCase(description: string, config: IntakeLlmConfig) {
  let micros = 0;
  try {
    const reply = await callIntakeModel(buildIntakeMessages(description), config);
    if (reply.usage) {
      micros = costMicros(reply.usage.inputTokens, reply.usage.outputTokens, config);
    }
    const parsed = LlmIntakeOutputSchema.safeParse(JSON.parse(reply.content));
    if (!parsed.success) throw new IntakeError("invalid_output");
    const outcome: EvalOutcome = {
      kind: "result",
      result: convertIntakeOutput(parsed.data, getProductionModels(MODEL_CATALOG)),
    };
    return { outcome, micros };
  } catch (error) {
    const code = error instanceof IntakeError ? error.code : "invalid_output";
    return { outcome: { kind: "error", code } as EvalOutcome, micros };
  }
}

async function main() {
  const config = configFromEnv();
  const file = EvalFileSchema.parse(
    JSON.parse(fs.readFileSync(path.join(process.cwd(), "evals/intake-cases.json"), "utf8")),
  );
  console.log(`Prompt ${INTAKE_PROMPT_VERSION} on ${config.model}, ${file.cases.length} cases\n`);

  let failed = 0;
  let totalMicros = 0;
  for (const testCase of file.cases) {
    const { outcome, micros } = await runCase(testCase.description, config);
    totalMicros += micros;
    const problems = checkEvalCase(testCase, outcome);
    if (problems.length > 0) failed += 1;
    console.log(`${problems.length === 0 ? "PASS" : "FAIL"}  ${testCase.id}`);
    for (const problem of problems) console.log(`        - ${problem}`);
  }
  console.log(`\n${file.cases.length - failed}/${file.cases.length} passed, about $${(totalMicros / 1_000_000).toFixed(4)} spent`);
  process.exit(failed === 0 ? 0 : 1);
}

void main();
