import type { Issue } from "../domain/types";

interface CommandPaletteProps {
  open: boolean;
  issues: Issue[];
  query: string;
  onQueryChange: (query: string) => void;
  onOpenIssue: (issueId: string) => void;
  onBulkDone: () => void;
}

export function CommandPalette({ open, issues, query, onQueryChange, onOpenIssue, onBulkDone }: CommandPaletteProps) {
  if (!open) return null;

  const matches = issues.filter((issue) =>
    `${issue.identifier} ${issue.title}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 bg-black/20 p-20">
      <div className="mx-auto max-w-2xl rounded bg-white shadow-xl">
        <input
          autoFocus
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          className="w-full border-b p-4 text-lg outline-none"
          placeholder="Search issues or run a command"
        />
        <button className="block w-full border-b p-3 text-left text-sm" onClick={onBulkDone}>
          Move selected issues to Done
        </button>
        {matches.slice(0, 8).map((issue) => (
          <button key={issue.id} className="block w-full p-3 text-left hover:bg-neutral-50" onClick={() => onOpenIssue(issue.id)}>
            <span className="mr-2 text-xs text-neutral-500">{issue.identifier}</span>
            {issue.title}
          </button>
        ))}
      </div>
    </div>
  );
}

