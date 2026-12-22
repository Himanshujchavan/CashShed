/**
 * Shared counters behind rate limiting and the daily LLM spend cap.
 *
 * Money is tracked in micro-dollars (1e-6 USD) so Redis can hold exact
 * integers. Implementations must make `reserveSpend` atomic: two concurrent
 * callers must never both succeed when only one fits under the cap.
 */
export interface GuardStore {
  /** Counts one hit in a fixed window and reports whether it is within `limit`. */
  hit(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<{ allowed: boolean; count: number }>;

  /** Adds `micros` to the counter only if the total stays at or under `capMicros`. */
  reserveSpend(
    key: string,
    micros: number,
    capMicros: number,
    ttlSeconds: number,
  ): Promise<boolean>;

  /** Corrects a reservation to actual usage (negative delta refunds). */
  adjustSpend(key: string, deltaMicros: number): Promise<void>;
}

export class GuardStoreUnavailableError extends Error {
  constructor(message = "Guard store is unavailable") {
    super(message);
    this.name = "GuardStoreUnavailableError";
  }
}
