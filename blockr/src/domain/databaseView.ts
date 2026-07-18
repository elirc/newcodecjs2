import type { Database, DatabaseEntry } from "./types";

export interface DatabaseFilter {
  property: string;
  operator: "is" | "is_not" | "contains";
  value: unknown;
}

export function filterEntries(entries: DatabaseEntry[], filters: DatabaseFilter[]): DatabaseEntry[] {
  return entries.filter((entry) =>
    filters.every((filter) => {
      const value = entry.propertyValues[filter.property];
      if (filter.operator === "is") return value === filter.value;
      if (filter.operator === "is_not") return value !== filter.value;
      return String(value ?? "").toLowerCase().includes(String(filter.value).toLowerCase());
    })
  );
}

export function groupEntriesForBoard(database: Database, entries: DatabaseEntry[], propertyName: string) {
  const property = database.properties.find((candidate) => candidate.name === propertyName);
  if (!property || property.type !== "select") throw new Error("Board grouping requires a select property");

  return (property.options ?? []).map((option) => ({
    option,
    entries: entries.filter((entry) => entry.propertyValues[propertyName] === option)
  }));
}

