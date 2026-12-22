import { describe, expect, it, vi } from "vitest";
import { clientIp } from "@/lib/guards/client-ip";
import { GuardStoreUnavailableError } from "@/lib/guards/guard-store";
import { MemoryGuardStore } from "@/lib/guards/memory-store";
import { UpstashGuardStore } from "@/lib/guards/upstash-store";

describe("memory guard store", () => {
  it("allows hits up to the limit, then blocks until the window ends", async () => {
    let now = 1_000_000;
    const store = new MemoryGuardStore(() => now);
    const results = [];
    for (let i = 0; i < 4; i += 1) results.push((await store.hit("k", 3, 60)).allowed);
    expect(results).toEqual([true, true, true, false]);
    now += 61_000;
    expect((await store.hit("k", 3, 60)).allowed).toBe(true);
  });

  it("keeps separate counters per key", async () => {
    const store = new MemoryGuardStore();
    await store.hit("a", 1, 60);
    expect((await store.hit("a", 1, 60)).allowed).toBe(false);
    expect((await store.hit("b", 1, 60)).allowed).toBe(true);
  });

  it("never lets reservations pass the cap, even when fired together", async () => {
    const store = new MemoryGuardStore();
    const outcomes = await Promise.all(
      Array.from({ length: 100 }, () => store.reserveSpend("day", 300, 1_000, 60)),
    );
    expect(outcomes.filter(Boolean)).toHaveLength(3);
    expect(store.spentMicros("day")).toBe(900);
  });

  it("refunds when actual usage is below the reservation", async () => {
    const store = new MemoryGuardStore();
    await store.reserveSpend("day", 500, 1_000, 60);
    await store.adjustSpend("day", -400);
    expect(store.spentMicros("day")).toBe(100);
    expect(await store.reserveSpend("day", 800, 1_000, 60)).toBe(true);
  });

  it("starts a fresh budget once the counter's TTL has passed", async () => {
    let now = 0;
    const store = new MemoryGuardStore(() => now);
    await store.reserveSpend("day", 900, 1_000, 10);
    expect(await store.reserveSpend("day", 900, 1_000, 10)).toBe(false);
    now += 11_000;
    expect(await store.reserveSpend("day", 900, 1_000, 10)).toBe(true);
  });
});

function upstash(handler: (body: unknown[], init: RequestInit) => Response | Promise<Response>) {
  const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) =>
    handler(JSON.parse(String(init?.body)), init ?? {}),
  ) as unknown as typeof fetch;
  return { store: new UpstashGuardStore("https://redis.example.test", "tok", fetchImpl), fetchImpl };
}

describe("Upstash guard store", () => {
  it("reserves with one atomic script call and reads the 0/1 result", async () => {
    const { store, fetchImpl } = upstash(() => Response.json({ result: 1 }));
    expect(await store.reserveSpend("spend", 250, 1_000_000, 3_600)).toBe(true);
    const [, init] = (fetchImpl as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]!;
    const body = JSON.parse(String(init.body)) as unknown[];
    expect(body[0]).toBe("EVAL");
    expect(body.slice(2)).toEqual([1, "spend", 250, 1_000_000, 3_600]);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("reports a refused reservation as false", async () => {
    const { store } = upstash(() => Response.json({ result: 0 }));
    expect(await store.reserveSpend("spend", 250, 100, 60)).toBe(false);
  });

  it("counts hits against the limit", async () => {
    const { store } = upstash(() => Response.json({ result: 7 }));
    expect(await store.hit("rl", 6, 600)).toEqual({ allowed: false, count: 7 });
  });

  it("raises when Redis is unreachable, so callers can fail closed", async () => {
    const { store } = upstash(() => {
      throw new Error("network down");
    });
    await expect(store.hit("rl", 1, 60)).rejects.toBeInstanceOf(GuardStoreUnavailableError);
  });

  it("raises on a non-200 reply or an error body", async () => {
    const down = upstash(() => new Response("nope", { status: 500 })).store;
    await expect(down.reserveSpend("k", 1, 2, 3)).rejects.toBeInstanceOf(GuardStoreUnavailableError);
    const bad = upstash(() => Response.json({ error: "ERR" })).store;
    await expect(bad.reserveSpend("k", 1, 2, 3)).rejects.toBeInstanceOf(GuardStoreUnavailableError);
  });

  it("raises if the reply is not the 0/1 it expects", async () => {
    const { store } = upstash(() => Response.json({ result: "maybe" }));
    await expect(store.reserveSpend("k", 1, 2, 3)).rejects.toBeInstanceOf(GuardStoreUnavailableError);
  });
});

describe("client IP", () => {
  it("uses the first x-forwarded-for entry", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "198.51.100.4, 10.0.0.1" }))).toBe("198.51.100.4");
  });

  it("falls back to x-real-ip, then to a shared bucket", () => {
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.9" }))).toBe("198.51.100.9");
    expect(clientIp(new Headers())).toBe("unknown");
  });

  it("refuses values that are not IP-shaped", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "not an ip; DROP" }))).toBe("unknown");
  });
});
