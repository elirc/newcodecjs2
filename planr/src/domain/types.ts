export type ID = string;

export type WorkspaceRole = "owner" | "admin" | "member" | "guest";
export type ProjectStatus = "backlog" | "planned" | "in_progress" | "completed" | "cancelled";
export type IssueStatus = "backlog" | "todo" | "in_progress" | "done" | "cancelled";
export type IssuePriority = "urgent" | "high" | "medium" | "low" | "none";

export interface Workspace {
  id: ID;
  name: string;
  slug: string;
  settings: Record<string, unknown>;
}

export interface Team {
  id: ID;
  workspaceId: ID;
  name: string;
  prefix: string;
  icon: string;
  workflowStatuses: IssueStatus[];
}

export interface Project {
  id: ID;
  teamId: ID;
  name: string;
  status: ProjectStatus;
  leadMemberId: ID | null;
  targetDate: string | null;
}

export interface RichTextDocument {
  type: "doc";
  content: unknown[];
}

export interface Issue {
  id: ID;
  workspaceId: ID;
  teamId: ID;
  projectId: ID | null;
  identifier: string;
  title: string;
  description: RichTextDocument;
  status: IssueStatus;
  priority: IssuePriority;
  assigneeMemberId: ID | null;
  labelIds: ID[];
  dueDate: string | null;
  estimate: number | null;
  sortOrder: number;
  parentIssueId: ID | null;
  updatedAt: string;
}

export interface Comment {
  id: ID;
  issueId: ID;
  authorMemberId: ID;
  body: RichTextDocument;
  createdAt: string;
}

export interface IssueHistory {
  id: ID;
  issueId: ID;
  field: keyof Issue;
  oldValue: unknown;
  newValue: unknown;
  actorMemberId: ID;
  timestamp: string;
}

export interface Label {
  id: ID;
  workspaceId: ID;
  name: string;
  color: string;
}

export interface Member {
  id: ID;
  userId: ID;
  workspaceId: ID;
  role: WorkspaceRole;
  displayName: string;
}

export type FilterOperator = "is" | "is_not" | "contains" | "before" | "after";

export interface FilterPredicate {
  field: "status" | "priority" | "assigneeMemberId" | "labelIds" | "dueDate" | "projectId";
  operator: FilterOperator;
  value: string | string[] | null;
}

export interface FilterGroup {
  combinator: "and" | "or";
  predicates: Array<FilterPredicate | FilterGroup>;
}

export interface SavedView {
  id: ID;
  workspaceId: ID;
  teamId: ID | null;
  ownerMemberId: ID;
  name: string;
  shared: boolean;
  filter: FilterGroup;
  sort: IssueSort;
}

export interface IssueSort {
  field: "updatedAt" | "priority" | "dueDate" | "sortOrder";
  direction: "asc" | "desc";
}

export interface WorkspaceEvent {
  id: ID;
  workspaceId: ID;
  syncId: number;
  type: "issue.created" | "issue.updated" | "issue.deleted" | "presence.changed";
  payload: Record<string, unknown>;
  createdAt: string;
}

