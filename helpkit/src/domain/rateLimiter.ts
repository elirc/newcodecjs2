export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
}

interface Bucket {
  count: number;
  resetAtMs: number;
}

export class FixedWindowRateLimiter {
  private buckets = new Map<string, Bucket>();

  constructor(private readonly limit: number, private readonly windowMs: number) {}

  check(key: string, nowMs = Date.now()): RateLimitDecision {
    const current = this.buckets.get(key);
    const bucket = !current || current.resetAtMs <= nowMs
      ? { count: 0, resetAtMs: nowMs + this.windowMs }
      : current;

    bucket.count += 1;
    this.buckets.set(key, bucket);

    return {
      allowed: bucket.count <= this.limit,
      remaining: Math.max(0, this.limit - bucket.count),
      resetAtMs: bucket.resetAtMs
    };
  }
}

