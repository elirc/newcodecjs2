import { describe, expect, it } from "vitest";
import { applyOptimisticPatch, createIssuePatchOperation, midpoint, rollbackPatch } from "./syncEngine";
import { issues } from "../data/seed";

describe("sync engine", () => {
  it("applies and rolls back optimistic issue patches", () => {
    const operation = createIssuePatchOperation({
      issueId: "iss_2",
      patch: { status: "done" },
      previous: { status: "todo" },
      now: "2026-07-04T12:00:00.000Z"
    });

    const optimistic = applyOptimisticPatch(issues, operation);
    expect(optimistic.find((issue) => issue.id === "iss_2")?.status).toBe("done");

    const rolledBack = rollbackPatch(optimistic, operation);
    expect(rolledBack.find((issue) => issue.id === "iss_2")?.status).toBe("todo");
  });

  it("generates a sort order between two neighbors", () => {
    expect(midpoint(1000, 2000)).toBe(1500);
  });
});

