import { describe, expect, it } from "vitest";
import { can, requireWorkspacePermission } from "./permissions";
import type { Member } from "./types";

const guest: Member = {
  id: "mem_guest",
  userId: "usr_guest",
  workspaceId: "wrk_1",
  role: "guest",
  displayName: "Guest"
};

describe("Planr permissions", () => {
  it("keeps guests read-only", () => {
    expect(can(guest, "issues.read")).toBe(true);
    expect(can(guest, "issues.write")).toBe(false);
  });

  it("rejects cross-workspace access", () => {
    expect(() => requireWorkspacePermission(guest, "wrk_2", "issues.read")).toThrow("workspace");
  });
});

