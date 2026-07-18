import type { ID, Issue, Member } from "./types";

export interface ProductAuditEvent {
  id: ID;
  workspaceId: ID;
  actorMemberId: ID;
  action: "issue.created" | "issue.updated" | "issue.deleted" | "bulk.updated" | "automation.executed";
  resourceType: "issue" | "bulk_operation" | "workflow_rule";
  resourceId: ID;
  traceId: ID;
  diff: Record<string, { before: unknown; after: unknown }>;
  createdAt: string;
}

export function buildIssueAuditEvent(input: {
  actor: Member;
  before: Issue;
  after: Issue;
  traceId?: ID;
  now?: string;
}): ProductAuditEvent {
  return {
    id: crypto.randomUUID(),
    workspaceId: input.after.workspaceId,
    actorMemberId: input.actor.id,
    action: "issue.updated",
    resourceType: "issue",
    resourceId: input.after.id,
    traceId: input.traceId ?? crypto.randomUUID(),
    diff: diffIssue(input.before, input.after),
    createdAt: input.now ?? new Date().toISOString()
  };
}

function diffIssue(before: Issue, after: Issue): ProductAuditEvent["diff"] {
  const diff: ProductAuditEvent["diff"] = {};
  for (const key of Object.keys(after) as Array<keyof Issue>) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      diff[key] = { before: before[key], after: after[key] };
    }
  }
  return diff;
}

