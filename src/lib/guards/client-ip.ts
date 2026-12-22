/**
 * Best-effort client IP for rate limiting. On Vercel the platform sets
 * `x-forwarded-for` itself, so its first entry cannot be spoofed by the
 * caller. Behind a proxy that appends instead, a caller could vary it, so
 * keep the Redis-backed daily spend cap as the real limit on cost.
 * Requests with no usable header share one bucket, which fails strict.
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const candidate = forwarded || headers.get("x-real-ip")?.trim();
  // Keep keys short and free of characters that could confuse Redis keys.
  return candidate && /^[0-9a-fA-F:.]{3,45}$/.test(candidate)
    ? candidate
    : "unknown";
}
