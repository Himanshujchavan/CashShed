import type { GuardStore } from "./guard-store";

type Windowed = { count: number; resetAt: number };

/**
 * In-process store for development and tests. It is not shared between
 * serverless instances, so production must use the Upstash store instead.
 */
export class MemoryGuardStore implements GuardStore {
  private readonly windows = new Map<string, Windowed>();
  private readonly spend = new Map<string, { micros: number; expiresAt: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  async hit(key: string, limit: number, windowSeconds: number) {
    const now = this.now();
    const existing = this.windows.get(key);
    const window =
      existing && existing.resetAt > now
        ? existing
        : { count: 0, resetAt: now + windowSeconds * 1000 };
    window.count += 1;
    this.windows.set(key, window);
    return { allowed: window.count <= limit, count: window.count };
  }

  async reserveSpend(
    key: string,
    micros: number,
    capMicros: number,
    ttlSeconds: number,
  ) {
    const now = this.now();
    const existing = this.spend.get(key);
    const current = existing && existing.expiresAt > now ? existing.micros : 0;
    if (current + micros > capMicros) return false;
    this.spend.set(key, {
      micros: current + micros,
      expiresAt: existing && existing.expiresAt > now ? existing.expiresAt : now + ttlSeconds * 1000,
    });
    return true;
  }

  async adjustSpend(key: string, deltaMicros: number) {
    const existing = this.spend.get(key);
    if (!existing) return;
    existing.micros = Math.max(0, existing.micros + deltaMicros);
  }

  /** Test helper: current reserved micro-dollars for a key. */
  spentMicros(key: string): number {
    return this.spend.get(key)?.micros ?? 0;
  }
}
