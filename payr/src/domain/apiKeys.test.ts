import { describe, expect, it } from "vitest";
import { createApiKey, revokeApiKey, verifyApiKey } from "./apiKeys";

describe("api keys", () => {
  it("shows the secret once and stores only a hash", () => {
    const created = createApiKey({ orgId: "org_1", type: "secret", mode: "live", createdBy: "mem_1" });

    expect(created.plaintextKey.startsWith("sk_live_")).toBe(true);
    expect(created.record.keyHash).not.toContain(created.plaintextKey);
    expect(verifyApiKey(created.plaintextKey, created.record)).toBe(true);
  });

  it("revoked keys no longer verify", () => {
    const created = createApiKey({ orgId: "org_1", type: "secret", mode: "test", createdBy: "mem_1" });
    const revoked = revokeApiKey(created.record, "2026-07-04T12:00:00.000Z");

    expect(verifyApiKey(created.plaintextKey, revoked)).toBe(false);
  });
});

