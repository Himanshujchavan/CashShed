import type { Model } from "@/data/models";
import {
  IntakeSuccessResponseSchema,
  type IntakeDraftLine,
  type IntakeSuccessResponse,
} from "@/lib/schemas/intake";
import {
  MAX_INPUT_TOKENS,
  MAX_OUTPUT_TOKENS,
  MAX_REQUESTS_PER_MONTH,
  MAX_WORKLOAD_LINES,
} from "@/lib/schemas/workload";
import { IntakeError } from "./errors";
import type { LlmIntakeOutput } from "./llm-output";
import { resolveModel } from "./model-aliases";

const MAX_ASSUMPTIONS = 8;
const MAX_TEXT_CHARS = 200;

/** Keeps model-written text short and free of control characters. */
function cleanText(value: string, maxChars: number): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, maxChars);
}

function clamp(
  raw: number,
  min: number,
  max: number,
  label: string,
  warnings: string[],
): number {
  const rounded = Math.round(raw);
  const clamped = Math.min(max, Math.max(min, rounded));
  if (clamped !== rounded) {
    warnings.push(`${label} was out of range and was set to ${clamped}.`);
  }
  return clamped;
}

/**
 * Turns the model's output into draft lines the form can show. Everything the
 * cost engine will later see is bounded, rounded and looked up here in plain
 * code, and the person reviews it before any cost is calculated.
 */
export function convertIntakeOutput(
  output: LlmIntakeOutput,
  catalog: readonly Model[],
): IntakeSuccessResponse {
  if (output.workloads.length === 0) throw new IntakeError("no_workload");

  const warnings: string[] = [];
  const inferred: Record<string, string[]> = {};
  const workloads = output.workloads.slice(0, MAX_WORKLOAD_LINES);
  if (output.workloads.length > MAX_WORKLOAD_LINES) {
    warnings.push(
      `Only the first ${MAX_WORKLOAD_LINES} workloads were kept.`,
    );
  }

  const lines: IntakeDraftLine[] = workloads.map((workload, index) => {
    const label = `Workload ${index + 1}`;
    const flagged = new Set<string>(workload.inferred_fields);

    const requestsPerMonth = clamp(
      workload.requests_per_month, 1, MAX_REQUESTS_PER_MONTH,
      `${label} requests per month`, warnings,
    );
    if (Math.round(workload.requests_per_month) < 1) flagged.add("requestsPerMonth");

    const avgInputTokens = clamp(
      workload.avg_input_tokens, 1, MAX_INPUT_TOKENS,
      `${label} input tokens`, warnings,
    );
    if (Math.round(workload.avg_input_tokens) < 1) flagged.add("avgInputTokens");

    const avgOutputTokens = clamp(
      workload.avg_output_tokens, 0, MAX_OUTPUT_TOKENS,
      `${label} output tokens`, warnings,
    );
    const sharedPrefixTokens = clamp(
      workload.shared_prefix_tokens, 0, avgInputTokens,
      `${label} shared prefix tokens`, warnings,
    );
    const deferrablePercent = clamp(
      workload.deferrable_percent, 0, 100,
      `${label} deferrable share`, warnings,
    );

    const match = resolveModel(workload.model_name, catalog);
    if (match.kind === "alias") {
      flagged.add("currentModelId");
      const target = catalog.find((model) => model.id === match.modelId);
      warnings.push(
        `${label}: "${cleanText(workload.model_name ?? "", 60)}" was mapped to ${target?.displayName ?? match.modelId}, the closest current model. Check it.`,
      );
    } else if (match.kind === "none" && workload.model_name?.trim()) {
      warnings.push(
        `${label}: could not match "${cleanText(workload.model_name, 60)}" to a priced model. Choose one below.`,
      );
    }

    if (flagged.size > 0) inferred[String(index)] = [...flagged];

    return {
      name: cleanText(workload.name, 80) || label,
      taskType: workload.task_type,
      currentModelId: match.modelId,
      requestsPerMonth,
      avgInputTokens,
      avgOutputTokens,
      sharedPrefixTokens,
      deferrable24hShare: deferrablePercent / 100,
      qualityRequirement: workload.quality_requirement,
    };
  });

  const assumptions = output.assumptions
    .map((text) => cleanText(text, MAX_TEXT_CHARS))
    .filter((text) => text.length > 0)
    .slice(0, MAX_ASSUMPTIONS);

  // Defence in depth: the response contract is enforced on the way out too.
  const response = IntakeSuccessResponseSchema.safeParse({
    lines,
    inferred,
    assumptions,
    warnings,
  });
  if (!response.success) throw new IntakeError("invalid_output");
  return response.data;
}
