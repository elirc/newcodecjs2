# Flow: Optimistic mutation lifecycle

Entry point:        Client sync — `createIssuePatchOperation` → `applyOptimisticPatch` → (server round-trip) → `acknowledgeOperation` or `rollbackPatch`, all in `src/domain/syncEngine.ts:19-51`
Auth/middleware:    n/a (client-side). The server side of the round-trip would be flow 05.
Validation:         None — inputs are typed `Partial<Issue>` and trusted. The caller must supply `previous` (the rollback snapshot) correctly; nothing verifies that `rollback`'s keys cover `patch`'s keys.
Business logic:     1. Create operation: id, `clientCreatedAt`, `status: "queued"`, the patch, and a caller-provided rollback snapshot (`syncEngine.ts:19-34`).
                    2. Apply optimistically: map over issues, spread patch, set `updatedAt = clientCreatedAt` (`syncEngine.ts:36-40`).
                    3a. On server ack: `acknowledgeOperation` removes the op from `pending` and advances `lastSyncId` with `Math.max` (`syncEngine.ts:46-51`).
                    3b. On failure: `rollbackPatch` re-applies the `rollback` snapshot (`syncEngine.ts:42-44`).
                    Invariants: (a) an op is either pending or acked, never both — holds, `pending` is filtered on ack; (b) rolling back restores the exact pre-patch field values — holds ONLY if the caller captured `previous` correctly and no *other* patch touched the same fields in between; (c) `lastSyncId` is monotonic — `Math.max` enforces it.
DB queries:         None; pure client state. (The server ack would come from flow 05, which — note — never actually emits events or sync ids. The two halves of this protocol don't meet.)
Side effects:       None; all functions are pure (return new arrays/objects). This is the most functionally-disciplined file in the repo.
Response:           n/a.
Failure modes:      - **Overlapping optimistic ops**: op1 patches `{status}`, op2 patches `{status, priority}`, op1 fails → `rollbackPatch(op1)` restores the status captured *before op1*, clobbering op2's optimistic status. Rollback is a blind snapshot re-apply, not an inverse-in-sequence. Correct undo with a pending queue requires either rebasing the remaining queue or rolling back all later ops too.
                    - `applyOptimisticPatch` stamps `updatedAt` from the **client clock** (`syncEngine.ts:38`). A skewed clock reorders the `updatedAt desc` list view (`page.tsx:37`) around the optimistic row.
                    - `MutationStatus` includes `"failed"` (`syncEngine.ts:3`) but no code ever sets it or handles it — the failure half of the state machine is declared and unimplemented.
                    - No retry, no dedupe (the operation id exists — `syncEngine.ts:27` — but is never used as an idempotency key on the send path; contrast bookr's `idempotency.ts` which does this properly).
Why it's built this way: Queue-of-patches-with-rollback is the textbook optimistic-UI model (`codex.md`: "Prefer optimistic updates with explicit rollback functions"), and keeping the functions pure makes them trivially testable (`syncEngine.test.ts:6-19` exploits exactly that). The missing piece a senior would add: rollback must account for the *rest of the queue*, and ack/failure must be driven by a real transport.
Focus-area notes:   - **System design**: this file is a state machine with three states and only two implemented transitions. Draw the full diagram (queued → acked, queued → failed → rolled-back/retried) and mark which edges exist in code.
    - **Concurrency**: interleave two ops on paper and run `rollbackPatch` on the first. This is the cheapest concurrency-bug reproduction in the whole workspace.
    - **TypeScript**: `Partial<Issue>` for both `patch` and `rollback` (`syncEngine.ts:10-11`) — the type can't express "rollback covers the same keys as patch". A generic `<K extends keyof Issue>` with `Pick<Issue, K>` for both would. Good exercise: write that signature.
    - **Testing**: the existing test rolls back the *only* op. Add (mentally) the two-overlapping-ops test and watch it fail.

## Deep Dive

```ts
// src/domain/syncEngine.ts:36-44
export function applyOptimisticPatch(issues: Issue[], operation: IssuePatchOperation): Issue[] {
  return issues.map((issue) =>
    issue.id === operation.issueId
      ? { ...issue, ...operation.patch, updatedAt: operation.clientCreatedAt }   // (A)
      : issue
  );
}

export function rollbackPatch(issues: Issue[], operation: IssuePatchOperation): Issue[] {
  return issues.map((issue) =>
    issue.id === operation.issueId ? { ...issue, ...operation.rollback } : issue // (B)
  );
}
```

- **(A)** Pure map, new array — the React-friendly shape; `setIssues(applyOptimisticPatch(...))` composes. The `updatedAt` overwrite is the subtle part: it makes the optimistic row *look* fresh in `updatedAt`-sorted views, which is presumably the point, but it uses the client clock, and note the rollback at (B) does **not** restore `updatedAt` unless the caller thought to include it in `previous` — so a rolled-back issue keeps its fake timestamp. Asymmetry between apply and rollback is the bug seed.
- **(B)** Restores only `rollback`'s keys. Correct for the single-op case; wrong the moment two pending ops overlap (see Failure modes). What invariant would make (B) safe? "At most one pending op per issue-field" — enforceable at `createIssuePatchOperation` time by checking `state.pending`, and nothing does.

```ts
// src/domain/syncEngine.ts:46-51
export function acknowledgeOperation(state: SyncState, operationId: ID, syncId: number): SyncState {
  return {
    lastSyncId: Math.max(state.lastSyncId, syncId),   // (C)
    pending: state.pending.filter((operation) => operation.id !== operationId)  // (D)
  };
}
```

- **(C)** Monotonic high-water mark — acks arriving out of order can't move the cursor backwards. This is the one concurrency detail the file gets exactly right.
- **(D)** Filter-by-id: acking an unknown id is a silent no-op (idempotent — good), but there's no transition of the op to `"acked"` status anywhere; the op just vanishes. If you wanted an outbox log for debugging, this design deletes the evidence.
