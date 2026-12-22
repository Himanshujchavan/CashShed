import type { ChatMessage } from "./prompt";

/** Hard ceiling on the model's reply. Ten workloads fit well inside it. */
export const INTAKE_MAX_OUTPUT_TOKENS = 1_200;

export type PricedIntakeModel = {
  inputPer1M: number;
  outputPer1M: number;
};

/**
 * Upper bound on prompt tokens. A tokenizer never produces more tokens than
 * the UTF-8 bytes it reads, so bytes are a safe (if generous) bound.
 */
export function inputTokenUpperBound(messages: readonly ChatMessage[]): number {
  const encoder = new TextEncoder();
  return messages.reduce(
    (total, message) => total + encoder.encode(message.content).length,
    0,
  );
}

/**
 * Cost in micro-dollars. A price in USD per 1M tokens equals micro-dollars
 * per token, so this is a plain multiply. Rounded up so we never undercount.
 */
export function costMicros(
  inputTokens: number,
  outputTokens: number,
  price: PricedIntakeModel,
): number {
  return Math.ceil(
    inputTokens * price.inputPer1M + outputTokens * price.outputPer1M,
  );
}

/** What one call could cost at most, reserved before the call is made. */
export function worstCaseMicros(
  messages: readonly ChatMessage[],
  price: PricedIntakeModel,
): number {
  return costMicros(
    inputTokenUpperBound(messages),
    INTAKE_MAX_OUTPUT_TOKENS,
    price,
  );
}

export function dailySpendKey(now: Date): string {
  return `intake:spend:${now.toISOString().slice(0, 10)}`;
}

export function usdToMicros(usd: number): number {
  return Math.round(usd * 1_000_000);
}
