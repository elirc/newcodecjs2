import { describe, expect, it } from "vitest";
import { filterIssues, sortIssues } from "./filterEngine";
import { issues } from "../data/seed";

describe("filter engine", () => {
  it("supports compound filters shared by board and list views", () => {
    const result = filterIssues(issues, {
      combinator: "and",
      predicates: [
        { field: "status", operator: "is", value: "todo" },
        { field: "labelIds", operator: "contains", value: "lbl_bug" }
      ]
    });

    expect(result.map((issue) => issue.identifier)).toEqual(["ENG-2"]);
  });

  it("sorts priorities by product severity rather than alphabetically", () => {
    const result = sortIssues(issues, { field: "priority", direction: "desc" });

    expect(result[0].priority).toBe("urgent");
  });
});

