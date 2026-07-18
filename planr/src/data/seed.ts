import type { Issue, Label, Member, Project, Team, Workspace } from "../domain/types";

export const workspace: Workspace = {
  id: "wrk_planr",
  name: "Acme Product",
  slug: "acme-product",
  settings: {}
};

export const members: Member[] = [
  { id: "mem_ada", userId: "usr_ada", workspaceId: workspace.id, role: "owner", displayName: "Ada" },
  { id: "mem_grace", userId: "usr_grace", workspaceId: workspace.id, role: "admin", displayName: "Grace" }
];

export const team: Team = {
  id: "team_eng",
  workspaceId: workspace.id,
  name: "Engineering",
  prefix: "ENG",
  icon: "bolt",
  workflowStatuses: ["backlog", "todo", "in_progress", "done", "cancelled"]
};

export const projects: Project[] = [
  { id: "proj_mobile", teamId: team.id, name: "Mobile polish", status: "in_progress", leadMemberId: "mem_ada", targetDate: "2026-08-31" }
];

export const labels: Label[] = [
  { id: "lbl_bug", workspaceId: workspace.id, name: "Bug", color: "#dc2626" },
  { id: "lbl_paper", workspaceId: workspace.id, name: "Paper cut", color: "#2563eb" }
];

export const issues: Issue[] = [
  {
    id: "iss_1",
    workspaceId: workspace.id,
    teamId: team.id,
    projectId: "proj_mobile",
    identifier: "ENG-1",
    title: "Persist board filters in the URL",
    description: { type: "doc", content: [] },
    status: "in_progress",
    priority: "high",
    assigneeMemberId: "mem_ada",
    labelIds: ["lbl_paper"],
    dueDate: "2026-07-18",
    estimate: 3,
    sortOrder: 1000,
    parentIssueId: null,
    updatedAt: "2026-07-01T16:00:00.000Z"
  },
  {
    id: "iss_2",
    workspaceId: workspace.id,
    teamId: team.id,
    projectId: "proj_mobile",
    identifier: "ENG-2",
    title: "Rollback failed optimistic status updates",
    description: { type: "doc", content: [] },
    status: "todo",
    priority: "urgent",
    assigneeMemberId: "mem_grace",
    labelIds: ["lbl_bug"],
    dueDate: null,
    estimate: 5,
    sortOrder: 2000,
    parentIssueId: null,
    updatedAt: "2026-07-02T16:00:00.000Z"
  }
];

