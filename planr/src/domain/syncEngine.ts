import type { ID, Issue, WorkspaceEvent } from "./types";

export type MutationStatus = "queued" | "acked" | "failed";

export interface IssuePatchOperation {
  id: ID;
  issueId: ID;
  clientCreatedAt: string;
  status: MutationStatus;
  patch: Partial<Issue>;
  rollback: Partial<Issue>;
}

export interface SyncState {
  lastSyncId: number;
  pending: IssuePatchOperation[];
}

export function createIssuePatchOperation(input: {
  id?: ID;
  issueId: ID;
  patch: Partial<Issue>;
  previous: Partial<Issue>;
  now?: string;
}): IssuePatchOperation {
  return {
    id: input.id ?? crypto.randomUUID(),
    issueId: input.issueId,
    clientCreatedAt: input.now ?? new Date().toISOString(),
    status: "queued",
    patch: input.patch,
    rollback: input.previous
  };
}

export function applyOptimisticPatch(issues: Issue[], operation: IssuePatchOperation): Issue[] {
  return issues.map((issue) =>
    issue.id === operation.issueId ? { ...issue, ...operation.patch, updatedAt: operation.clientCreatedAt } : issue
  );
}

export function rollbackPatch(issues: Issue[], operation: IssuePatchOperation): Issue[] {
  return issues.map((issue) => (issue.id === operation.issueId ? { ...issue, ...operation.rollback } : issue));
}

export function acknowledgeOperation(state: SyncState, operationId: ID, syncId: number): SyncState {
  return {
    lastSyncId: Math.max(state.lastSyncId, syncId),
    pending: state.pending.filter((operation) => operation.id !== operationId)
  };
}

export function mergeWorkspaceEvent(issues: Issue[], event: WorkspaceEvent, state: SyncState): Issue[] {
  if (event.type !== "issue.updated") return issues;

  const issueId = String(event.payload.issueId);
  const patch = event.payload.patch as Partial<Issue>;
  const hasLocalConflict = state.pending.some(
    (operation) => operation.issueId === issueId && Object.keys(operation.patch).some((field) => field in patch)
  );

  if (hasLocalConflict) return issues;

  return issues.map((issue) => (issue.id === issueId ? { ...issue, ...patch } : issue));
}

export function midpoint(before: number | null, after: number | null): number {
  if (before === null && after === null) return 1000;
  if (before === null && after !== null) return after - 1000;
  if (before !== null && after === null) return before + 1000;
  return (before + after) / 2;
}

