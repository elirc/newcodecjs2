import type { FilterGroup, FilterPredicate, Issue, IssueSort } from "./types";

export function filterIssues(issues: Issue[], filter: FilterGroup): Issue[] {
  return issues.filter((issue) => evaluateGroup(issue, filter));
}

export function sortIssues(issues: Issue[], sort: IssueSort): Issue[] {
  return [...issues].sort((left, right) => {
    const a = sortableValue(left, sort.field);
    const b = sortableValue(right, sort.field);
    const result = a > b ? 1 : a < b ? -1 : 0;
    return sort.direction === "asc" ? result : -result;
  });
}

export function encodeFilter(filter: FilterGroup): string {
  return encodeURIComponent(JSON.stringify(filter));
}

export function decodeFilter(serialized: string): FilterGroup {
  return JSON.parse(decodeURIComponent(serialized)) as FilterGroup;
}

function evaluateGroup(issue: Issue, group: FilterGroup): boolean {
  const results = group.predicates.map((predicate) =>
    "predicates" in predicate ? evaluateGroup(issue, predicate) : evaluatePredicate(issue, predicate)
  );

  return group.combinator === "and" ? results.every(Boolean) : results.some(Boolean);
}

function evaluatePredicate(issue: Issue, predicate: FilterPredicate): boolean {
  const fieldValue = issue[predicate.field];

  switch (predicate.operator) {
    case "is":
      return Array.isArray(fieldValue)
        ? fieldValue.some((value) => asArray(predicate.value).includes(value))
        : fieldValue === predicate.value;
    case "is_not":
      return !evaluatePredicate(issue, { ...predicate, operator: "is" });
    case "contains":
      return Array.isArray(fieldValue) && fieldValue.some((value) => asArray(predicate.value).includes(value));
    case "before":
      return typeof fieldValue === "string" && typeof predicate.value === "string" && fieldValue < predicate.value;
    case "after":
      return typeof fieldValue === "string" && typeof predicate.value === "string" && fieldValue > predicate.value;
  }
}

function sortableValue(issue: Issue, field: IssueSort["field"]): string | number {
  if (field === "priority") {
    const rank = { urgent: 5, high: 4, medium: 3, low: 2, none: 1 };
    return rank[issue.priority];
  }

  return issue[field] ?? "";
}

function asArray(value: string | string[] | null): string[] {
  if (value === null) return [];
  return Array.isArray(value) ? value : [value];
}

