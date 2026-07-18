import { describe, expect, it } from "vitest";
import { filterEntries, groupEntriesForBoard } from "./databaseView";
import { database, entries } from "../data/seed";

describe("database views", () => {
  it("filters entries by typed property values", () => {
    expect(filterEntries(entries, [{ property: "Status", operator: "is", value: "Doing" }])).toHaveLength(1);
  });

  it("groups entries by select property for board views", () => {
    const groups = groupEntriesForBoard(database, entries, "Status");

    expect(groups.find((group) => group.option === "Doing")?.entries).toHaveLength(1);
  });
});

