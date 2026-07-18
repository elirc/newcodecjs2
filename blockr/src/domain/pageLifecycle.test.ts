import { describe, expect, it } from "vitest";
import { archivePageTree } from "./pageLifecycle";
import { pages } from "../data/seed";

describe("page lifecycle", () => {
  it("archives a page and descendants", () => {
    const archived = archivePageTree(pages, "pg_home", "2026-07-04T12:00:00.000Z");

    expect(archived.find((page) => page.id === "pg_home")?.archivedAt).not.toBeNull();
    expect(archived.find((page) => page.id === "pg_roadmap")?.archivedAt).not.toBeNull();
  });
});

