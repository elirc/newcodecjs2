import type { Issue, IssueStatus } from "../domain/types";
import { filterIssues, sortIssues } from "../domain/filterEngine";
import { midpoint } from "../domain/syncEngine";

interface IssueBoardProps {
  issues: Issue[];
  filter: Parameters<typeof filterIssues>[1];
  onMoveIssue: (issueId: string, patch: Pick<Issue, "status" | "sortOrder">) => void;
}

const columns: IssueStatus[] = ["backlog", "todo", "in_progress", "done", "cancelled"];

export function IssueBoard({ issues, filter, onMoveIssue }: IssueBoardProps) {
  const visible = sortIssues(filterIssues(issues, filter), { field: "sortOrder", direction: "asc" });

  return (
    <section className="grid grid-cols-5 gap-3">
      {columns.map((status) => {
        const columnIssues = visible.filter((issue) => issue.status === status);
        return (
          <div key={status} className="rounded border bg-neutral-50 p-3">
            <header className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold capitalize">{status.replace("_", " ")}</h2>
              <span className="text-xs text-neutral-500">{columnIssues.length}</span>
            </header>
            <div className="space-y-2">
              {columnIssues.map((issue, index) => (
                <button
                  key={issue.id}
                  className="block w-full rounded border bg-white p-3 text-left shadow-sm"
                  onClick={() => {
                    const before = columnIssues[index - 1]?.sortOrder ?? null;
                    const after = columnIssues[index + 1]?.sortOrder ?? null;
                    onMoveIssue(issue.id, { status, sortOrder: midpoint(before, after) });
                  }}
                >
                  <div className="text-xs text-neutral-500">{issue.identifier}</div>
                  <div className="text-sm font-medium">{issue.title}</div>
                  <div className="mt-2 text-xs capitalize">{issue.priority}</div>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

