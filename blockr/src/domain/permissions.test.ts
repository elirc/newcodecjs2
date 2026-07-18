import { describe, expect, it } from "vitest";
import { canAccessPage } from "./permissions";
import { pages, permissions, workspace } from "../data/seed";

describe("permissions", () => {
  it("inherits workspace permission from parent page", () => {
    expect(canAccessPage({
      pages,
      permissions,
      pageId: "pg_roadmap",
      userId: "usr_2",
      workspaceId: workspace.id,
      required: "can_view"
    })).toBe(true);
  });
});

