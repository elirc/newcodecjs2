# Planr Senior Engineer Journal

## Day 1: Choosing The Center Of The System

The center of Planr is not the kanban board. It is the issue stream. The board, list, command palette, saved views, and real-time sync all read and write the same issue model. That is why the shared filter engine lives in `src/domain/filterEngine.ts` instead of inside a React component.

For a junior engineer, this is the first big lesson: when two screens need identical behavior, avoid duplicating that behavior in both screens. Put it in a small, testable domain module.

```ts
const visibleIssues = filterIssues(issues, view.query);
const sortedIssues = sortIssues(visibleIssues, view.sort);
```

The board groups by status after filtering. The list renders rows after filtering. The engine does not know or care which UI is using it.

## Day 2: Optimistic UI Without Wishful Thinking

Linear feels instant because the client updates first and asks the server to catch up. The dangerous version of this pattern is "just set state and hope." The safer version stores a rollback snapshot with every local mutation.

In `src/domain/syncEngine.ts`, every optimistic operation has:

- a local operation id
- a patch to apply immediately
- a rollback patch
- a status that moves from `queued` to `acked` or `failed`

That gives the UI enough information to show pending state, retry after reconnect, and undo a failed change.

```ts
const operation = createIssuePatchOperation({
  issueId,
  patch: { status: "done" },
  previous: { status: issue.status }
});
```

This is not a full CRDT. That is intentional. A junior-level production slice should first make the failure states visible and explicit before trying to solve distributed editing.

## Day 3: Sort Order And Dragging

Reordering a board by rewriting every row is expensive. Planr uses a fractional `sortOrder` field so a moved issue can be placed between two neighbors.

The idea is:

```ts
const nextOrder = midpoint(before?.sortOrder, after?.sortOrder);
```

This is enough for a learning clone. In a real product, I would eventually swap in a fractional indexing package because repeated midpoint operations can run out of useful precision.

## Day 4: Real-Time Is An Invalidation Problem

Real-time updates are not magic. The important question is: "What local state is invalid after this event?"

Planr models server events as `WorkspaceEvent` records. When a user changes an issue, everyone in that workspace receives an `issue.updated` event. The client merges the patch if it does not conflict with a pending local mutation.

The product rule is simple: the user should never lose their local edit silently. If a server event touches the same field as a queued local operation, show a conflict state and let the sync engine retry or rollback.

## Day 5: Automation Belongs Behind The Mutation

Workflow rules run after a successful server mutation. They are not a UI concern.

Example:

```json
{
  "trigger": { "field": "status", "value": "done" },
  "action": { "type": "assign_to_qa", "params": { "memberId": "mem_qa" } }
}
```

Keeping automation in the domain layer lets us run the same logic whether an issue changed from the board, list, bulk action, or API.

## Code Review Checklist

- Does every query include `workspaceId` or a derived team/project scoped to the workspace?
- Does the UI use the shared filter engine instead of local one-off filters?
- Does each optimistic update have a rollback path?
- Is every issue mutation recorded in `IssueHistory`?
- Could a keyboard shortcut accidentally trigger while typing in an editor?

## Enterprise Readiness Addendum

The second pass adds `src/domain/permissions.ts` and `src/domain/auditTrail.ts`.

`permissions.ts` is the server-side gate. UI affordances can hide buttons, but route handlers must call `requireWorkspacePermission` before changing issues, views, automations, or workspace settings.

`auditTrail.ts` is intentionally separate from `IssueHistory`. History is user-facing product context. Audit events are compliance and operations data: actor, trace id, resource id, action, and a structured diff. In a production system those events would go to an append-only table or event stream.

The tests under `src/domain/*.test.ts` protect the highest-risk logic: filters, optimistic rollback, fractional ordering, and tenant permissions.
