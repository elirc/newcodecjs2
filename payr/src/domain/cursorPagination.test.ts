import { describe, expect, it } from "vitest";
import { pageByCreatedAt } from "./cursorPagination";

describe("cursor pagination", () => {
  it("returns stable pages based on createdAt and id", () => {
    const first = pageByCreatedAt(
      [
        { id: "a", createdAt: "2026-07-04T12:00:00.000Z" },
        { id: "b", createdAt: "2026-07-04T12:00:00.000Z" },
        { id: "c", createdAt: "2026-07-03T12:00:00.000Z" }
      ],
      { limit: 2 }
    );

    const second = pageByCreatedAt(
      [
        { id: "a", createdAt: "2026-07-04T12:00:00.000Z" },
        { id: "b", createdAt: "2026-07-04T12:00:00.000Z" },
        { id: "c", createdAt: "2026-07-03T12:00:00.000Z" }
      ],
      { limit: 2, cursor: first.nextCursor ?? undefined }
    );

    expect(first.data).toHaveLength(2);
    expect(second.data.map((row) => row.id)).toEqual(["c"]);
  });
});

