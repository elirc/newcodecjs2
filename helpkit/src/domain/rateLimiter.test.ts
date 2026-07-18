import { describe, expect, it } from "vitest";
import { FixedWindowRateLimiter } from "./rateLimiter";

describe("rate limiter", () => {
  it("blocks requests after the fixed-window limit", () => {
    const limiter = new FixedWindowRateLimiter(2, 60_000);

    expect(limiter.check("widget:pk", 0).allowed).toBe(true);
    expect(limiter.check("widget:pk", 1).allowed).toBe(true);
    expect(limiter.check("widget:pk", 2).allowed).toBe(false);
  });
});

