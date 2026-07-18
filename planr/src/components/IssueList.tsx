import type { Issue, IssueSort, FilterGroup } from "../domain/types";
import { filterIssues, sortIssues } from "../domain/filterEngine";

interface IssueListProps {
  issues: Issue[];
  filter: FilterGroup;
  sort: IssueSort;
  selectedIssueIds: string[];
  onToggleSelected: (issueId: string) => void;
  onOpenIssue: (issueId: string) => void;
}

export function IssueList({ issues, filter, sort, selectedIssueIds, onToggleSelected, onOpenIssue }: IssueListProps) {
  const rows = sortIssues(filterIssues(issues, filter), sort);

  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b text-left text-xs uppercase text-neutral-500">
          <th className="w-10 p-2" />
          <th className="p-2">Issue</th>
          <th className="p-2">Status</th>
          <th className="p-2">Priority</th>
          <th className="p-2">Due</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((issue) => (
          <tr key={issue.id} className="border-b hover:bg-neutral-50">
            <td className="p-2">
              <input
                type="checkbox"
                checked={selectedIssueIds.includes(issue.id)}
                onChange={() => onToggleSelected(issue.id)}
                aria-label={`Select ${issue.identifier}`}
              />
            </td>
            <td className="p-2">
              <button className="text-left" onClick={() => onOpenIssue(issue.id)}>
                <span className="mr-2 text-neutral-500">{issue.identifier}</span>
                {issue.title}
              </button>
            </td>
            <td className="p-2 capitalize">{issue.status.replace("_", " ")}</td>
            <td className="p-2 capitalize">{issue.priority}</td>
            <td className="p-2">{issue.dueDate ?? "None"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

