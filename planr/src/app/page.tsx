"use client";

import { useState } from "react";
import { IssueBoard } from "../components/IssueBoard";
import { IssueList } from "../components/IssueList";
import { CommandPalette } from "../components/CommandPalette";
import { issues as seedIssues } from "../data/seed";
import type { FilterGroup, Issue } from "../domain/types";

const defaultFilter: FilterGroup = { combinator: "and", predicates: [] };

export default function PlanrPage() {
  const [issues, setIssues] = useState<Issue[]>(seedIssues);
  const [selectedIssueIds, setSelectedIssueIds] = useState<string[]>([]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState("");

  function patchIssue(issueId: string, patch: Partial<Issue>) {
    setIssues((current) => current.map((issue) => issue.id === issueId ? { ...issue, ...patch } : issue));
  }

  return (
    <main className="min-h-screen bg-white p-6 text-neutral-950">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Planr</h1>
          <p className="text-sm text-neutral-500">Keyboard-first issue tracking</p>
        </div>
        <button className="rounded border px-3 py-2 text-sm" onClick={() => setPaletteOpen(true)}>Command palette</button>
      </header>
      <div className="mb-8">
        <IssueBoard issues={issues} filter={defaultFilter} onMoveIssue={(issueId, patch) => patchIssue(issueId, patch)} />
      </div>
      <IssueList
        issues={issues}
        filter={defaultFilter}
        sort={{ field: "updatedAt", direction: "desc" }}
        selectedIssueIds={selectedIssueIds}
        onToggleSelected={(issueId) => setSelectedIssueIds((ids) => ids.includes(issueId) ? ids.filter((id) => id !== issueId) : [...ids, issueId])}
        onOpenIssue={(issueId) => alert(`Open ${issueId}`)}
      />
      <CommandPalette
        open={paletteOpen}
        issues={issues}
        query={query}
        onQueryChange={setQuery}
        onOpenIssue={(issueId) => {
          setPaletteOpen(false);
          alert(`Open ${issueId}`);
        }}
        onBulkDone={() => {
          setIssues((current) => current.map((issue) => selectedIssueIds.includes(issue.id) ? { ...issue, status: "done" } : issue));
          setPaletteOpen(false);
        }}
      />
    </main>
  );
}

