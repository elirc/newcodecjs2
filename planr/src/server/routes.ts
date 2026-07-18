import { z } from "zod";
import { filterIssues, sortIssues } from "../domain/filterEngine";
import { evaluateRules, type WorkflowRule } from "../domain/workflowRules";
import type { Issue, IssueHistory } from "../domain/types";

const issuePatchSchema = z.object({
  workspaceId: z.string(),
  actorMemberId: z.string(),
  patch: z.object({
    title: z.string().optional(),
    status: z.enum(["backlog", "todo", "in_progress", "done", "cancelled"]).optional(),
    priority: z.enum(["urgent", "high", "medium", "low", "none"]).optional(),
    assigneeMemberId: z.string().nullable().optional()
  })
});

export interface PlanrStore {
  issues: Issue[];
  history: IssueHistory[];
  rules: WorkflowRule[];
}

export function listIssues(store: PlanrStore, request: { workspaceId: string; filter: string; sort: string }) {
  const scoped = store.issues.filter((issue) => issue.workspaceId === request.workspaceId);
  const filter = JSON.parse(request.filter);
  const sort = JSON.parse(request.sort);
  return sortIssues(filterIssues(scoped, filter), sort);
}

export function patchIssue(store: PlanrStore, issueId: string, body: unknown): Issue {
  const input = issuePatchSchema.parse(body);
  const issue = store.issues.find((candidate) => candidate.id === issueId && candidate.workspaceId === input.workspaceId);
  if (!issue) throw new Error("Issue not found");

  const updated: Issue = { ...issue, ...input.patch, updatedAt: new Date().toISOString() };
  store.issues = store.issues.map((candidate) => (candidate.id === issueId ? updated : candidate));

  for (const [field, newValue] of Object.entries(input.patch)) {
    store.history.push({
      id: crypto.randomUUID(),
      issueId,
      field: field as keyof Issue,
      oldValue: issue[field as keyof Issue],
      newValue,
      actorMemberId: input.actorMemberId,
      timestamp: updated.updatedAt
    });
  }

  const effects = evaluateRules(issue, updated, store.rules.filter((rule) => rule.teamId === updated.teamId));
  for (const effect of effects) {
    if (effect.issuePatch) store.issues = store.issues.map((candidate) => candidate.id === issueId ? { ...candidate, ...effect.issuePatch } : candidate);
  }

  return updated;
}

