import { describe, expect, it } from "vitest";
import { buildSearchDocuments, searchDocuments } from "./searchIndex";
import { blocks, pages, workspace } from "../data/seed";

describe("search index", () => {
  it("indexes page titles and block text", () => {
    const documents = buildSearchDocuments(pages, blocks);
    const results = searchDocuments(documents, "launch", workspace.id);

    expect(results[0].pageId).toBe("pg_home");
  });
});

