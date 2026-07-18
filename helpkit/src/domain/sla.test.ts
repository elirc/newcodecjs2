import { describe, expect, it } from "vitest";
import { calculateSlaStatus } from "./sla";
import { conversation } from "../data/seed";

describe("SLA policy", () => {
  it("marks first response as breached when no agent replies before due time", () => {
    const status = calculateSlaStatus({
      conversation: { ...conversation, firstResponseAt: null },
      messages: [],
      policy: { firstResponseMinutes: 10, resolutionMinutes: 60 },
      createdAt: "2026-07-04T12:00:00.000Z",
      now: "2026-07-04T12:11:00.000Z"
    });

    expect(status.firstResponseBreached).toBe(true);
  });
});

