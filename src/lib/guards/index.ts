import "server-only";
import { envServer } from "@/lib/env.server";
import { GuardStoreUnavailableError, type GuardStore } from "./guard-store";
import { MemoryGuardStore } from "./memory-store";
import { UpstashGuardStore } from "./upstash-store";

/** A store that always fails, so production never silently runs unguarded. */
const unavailableStore: GuardStore = {
  async hit() {
    throw new GuardStoreUnavailableError("Redis is not configured");
  },
  async reserveSpend() {
    throw new GuardStoreUnavailableError("Redis is not configured");
  },
  async adjustSpend() {
    throw new GuardStoreUnavailableError("Redis is not configured");
  },
};

let cached: GuardStore | null = null;

/**
 * Upstash when configured. Otherwise an in-memory store in development and
 * tests, and a failing store in production (callers then fail closed).
 */
export function getGuardStore(): GuardStore {
  if (cached) return cached;
  if (envServer.UPSTASH_REDIS_REST_URL && envServer.UPSTASH_REDIS_REST_TOKEN) {
    cached = new UpstashGuardStore(
      envServer.UPSTASH_REDIS_REST_URL,
      envServer.UPSTASH_REDIS_REST_TOKEN,
    );
  } else if (envServer.NODE_ENV === "production") {
    cached = unavailableStore;
  } else {
    cached = new MemoryGuardStore();
  }
  return cached;
}
