import { describe, expect, it } from "vitest";
import { assignRoundRobin, resurfaceSnoozed } from "./routing";
import { agents, conversation, team } from "../data/seed";

describe("routing", () => {
  it("assigns round-robin to an online agent and increments the index", () => {
    const result = assignRoundRobin({ conversation: { ...conversation, assignedAgentId: null }, team, agents });

    expect(result.conversation.assignedAgentId).toBe("agt_1");
    expect(result.team.roundRobinIndex).toBe(1);
  });

  it("resurfaces snoozed conversations when their wake time passes", () => {
    const [resurfaced] = resurfaceSnoozed(
      [{ ...conversation, status: "snoozed", snoozedUntil: "2026-07-04T10:00:00.000Z" }],
      "2026-07-04T12:00:00.000Z"
    );

    expect(resurfaced.status).toBe("open");
  });
});

