import { describe, expect, it } from "vitest";
import { buildPageTree, wouldCreatePageCycle } from "./blockTree";
import { pages } from "../data/seed";

describe("page tree", () => {
  it("builds nested page nodes", () => {
    const tree = buildPageTree(pages);

    expect(tree[0].children[0].item.id).toBe("pg_roadmap");
  });

  it("rejects moves that would create a cycle", () => {
    expect(wouldCreatePageCycle(pages, "pg_home", "pg_roadmap")).toBe(true);
  });
});

