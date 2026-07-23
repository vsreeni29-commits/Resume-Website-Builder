import { tooManyRequests } from "./errors";

interface Bucket {
  count: number;
  resetAt: number;
}

// In-memory sliding-window limiter. Suitable for a single instance; swap for a
// Redis-backed store when scaling horizontally (see docs/SECURITY.md).
const buckets = new Map<string, Bucket>();

const LIMITS: Record<string, { limit: number; windowMs: number }> = {
  auth: { limit: 10, windowMs: 60_000 },
  export: { limit: 6, windowMs: 60_000 },
  analyze: { limit: 15, windowMs: 60_000 },
  import: { limit: 10, windowMs: 60_000 },
  mutate: { limit: 240, windowMs: 60_000 },
};

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || "local";
}

export function rateLimit(req: Request, bucketName: keyof typeof LIMITS): void {
  if (process.env.DISABLE_RATE_LIMIT === "1" || process.env.NODE_ENV === "test") return;
  const cfg = LIMITS[bucketName] ?? LIMITS.mutate!;
  const key = `${bucketName}:${clientIp(req)}`;
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + cfg.windowMs });
    return;
  }
  bucket.count += 1;
  if (bucket.count > cfg.limit) throw tooManyRequests();
}
