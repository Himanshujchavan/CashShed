import { GuardStoreUnavailableError, type GuardStore } from "./guard-store";

type Fetch = typeof fetch;

const REQUEST_TIMEOUT_MS = 2_000;

// KEYS[1] = counter. ARGV = amount, cap, ttl. Check-and-add in one step, so
// concurrent requests cannot both pass when only one fits.
const RESERVE_SCRIPT = `
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
if current + tonumber(ARGV[1]) > tonumber(ARGV[2]) then return 0 end
redis.call('INCRBY', KEYS[1], ARGV[1])
if redis.call('TTL', KEYS[1]) < 0 then redis.call('EXPIRE', KEYS[1], ARGV[3]) end
return 1
`;

// KEYS[1] = window counter. ARGV = window seconds.
const HIT_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return count
`;

/** Upstash Redis over its REST API. Any failure raises, so callers can fail closed. */
export class UpstashGuardStore implements GuardStore {
  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly fetchImpl: Fetch = fetch,
  ) {}

  private async command(args: readonly (string | number)[]): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetchImpl(this.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(args),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: "no-store",
      });
    } catch {
      throw new GuardStoreUnavailableError();
    }
    if (!response.ok) throw new GuardStoreUnavailableError();
    const body = (await response.json().catch(() => null)) as {
      result?: unknown;
      error?: unknown;
    } | null;
    if (!body || body.error !== undefined) throw new GuardStoreUnavailableError();
    return body.result;
  }

  async hit(key: string, limit: number, windowSeconds: number) {
    const result = await this.command([
      "EVAL", HIT_SCRIPT, 1, key, windowSeconds,
    ]);
    const count = Number(result);
    if (!Number.isFinite(count)) throw new GuardStoreUnavailableError();
    return { allowed: count <= limit, count };
  }

  async reserveSpend(
    key: string,
    micros: number,
    capMicros: number,
    ttlSeconds: number,
  ) {
    const result = await this.command([
      "EVAL", RESERVE_SCRIPT, 1, key, micros, capMicros, ttlSeconds,
    ]);
    if (result !== 0 && result !== 1) throw new GuardStoreUnavailableError();
    return result === 1;
  }

  async adjustSpend(key: string, deltaMicros: number) {
    if (deltaMicros === 0) return;
    await this.command(["INCRBY", key, Math.round(deltaMicros)]);
  }
}
