# Flow: Workspace event merge (realtime sync)

Entry point:        WebSocket-style event — a `WorkspaceEvent` arriving from the server → `mergeWorkspaceEvent` in `src/domain/syncEngine.ts:53-65`
Auth/middleware:    None modeled. The event is trusted to belong to the client's workspace; `event.workspaceId` (`types.ts:121`) is never checked against anything.
Validation:         None. `event.payload` is `Record<string, unknown>` (`types.ts:124`) and both reads out of it are unvalidated: `String(event.payload.issueId)` and `event.payload.patch as Partial<Issue>` (`syncEngine.ts:56-57`).
Business logic:     1. Ignore anything that isn't `issue.updated` (`syncEngine.ts:54`) — `issue.created`, `issue.deleted`, `presence.changed` (all declared in `types.ts:123`) are silently dropped, so a remotely-created issue never appears and a deleted one never disappears.
                    2. Extract `issueId` and `patch` from the payload (`syncEngine.ts:56-57`).
                    3. Conflict check: does any *pending local op* on the same issue touch any of the same fields? (`syncEngine.ts:58-60`).
                    4. If conflict → return issues unchanged (drop the remote event). If not → merge the patch (`syncEngine.ts:62-64`).
                    Invariant intended: local unacked changes must not be clobbered by remote echoes. Holds. Invariant NOT handled: remote changes must eventually be applied — a conflicting event is dropped *forever*, with no re-fetch, no buffer, no `lastSyncId` bump.
DB queries:         None; pure function over client state.
Side effects:       None.
Response:           New `Issue[]`.
Failure modes:      - `event.payload.issueId` missing → `String(undefined)` = `"undefined"` → matches no issue → silent no-op. Wrong shape fails invisibly rather than loudly.
                    - `payload.patch` isn't a valid partial issue → `as Partial<Issue>` waves it through; garbage fields are spread into the issue object at `syncEngine.ts:64`. The `Issue` type now lies at runtime.
                    - **Conflict granularity**: the check is per-*event*, not per-*field*. If a pending op touches `status` and the remote patch touches `status` **and** `title`, the entire event is dropped — the non-conflicting `title` change is lost too.
                    - **Dropped means dropped**: `mergeWorkspaceEvent` doesn't update `state.lastSyncId` (only `acknowledgeOperation` does, `syncEngine.ts:48`), so there isn't even a cursor gap to detect the loss later. The client permanently diverges from the server until a full refetch that no code performs.
                    - Own-echo problem: when the server broadcasts the event caused by *your* op, it conflicts with your still-pending op and gets dropped — accidentally correct behavior! Then your ack removes the op. But if the ack arrives *before* the echo, the echo applies harmlessly. Order-dependent by luck, not design.
Why it's built this way: "Local pending wins, drop remote" is the simplest possible conflict policy and is honest about being one — no merge, no operational transform. A senior would (1) buffer conflicting events keyed by field and apply the non-conflicting subset, or more realistically (2) drop-and-mark-dirty → refetch the issue after the pending queue drains. Both need the `lastSyncId` bookkeeping this function skips.
Focus-area notes:   - **System design**: this is the client half of a sync protocol whose server half (flow 05) never emits events. Trace the `WorkspaceEvent.syncId` field (`types.ts:122`) through the repo: it is written nowhere. The protocol exists only as types — a good lesson in how types can describe a design that code doesn't implement.
    - **TypeScript**: `Record<string, unknown>` payload + `as Partial<Issue>` is the repo's second big decorative-typing site (after flow 04's `JSON.parse`). Exercise: replace the payload with a discriminated union per event type (`{ type: "issue.updated"; payload: { issueId: ID; patch: Partial<Issue> } } | …`) and watch the casts disappear.
    - **Testing**: `syncEngine.test.ts` doesn't test this function at all — the hardest logic in the file has zero coverage. First test to write: pending op on `status`, remote event patching `status` + `title`; assert `title` is (currently) lost.

## Deep Dive

```ts
// src/domain/syncEngine.ts:53-65
export function mergeWorkspaceEvent(issues: Issue[], event: WorkspaceEvent, state: SyncState): Issue[] {
  if (event.type !== "issue.updated") return issues;                    // (A)

  const issueId = String(event.payload.issueId);                        // (B)
  const patch = event.payload.patch as Partial<Issue>;                  // (C)
  const hasLocalConflict = state.pending.some(
    (operation) => operation.issueId === issueId &&
      Object.keys(operation.patch).some((field) => field in patch)      // (D)
  );

  if (hasLocalConflict) return issues;                                  // (E)

  return issues.map((issue) => (issue.id === issueId ? { ...issue, ...patch } : issue)); // (F)
}
```

- **(A)** A type guard by early return. Three of the four declared event types fall through here — check `types.ts:123` and ask which consumer handles `issue.created`. (Answer: nobody; the union is aspirational.)
- **(B)** `String(...)` on `unknown` — never throws, which sounds robust and is actually the problem: malformed events degrade to no-ops instead of errors, so a protocol bug ships silently.
- **(C)** The load-bearing unsafe cast. Everything after this line trusts a network payload as `Partial<Issue>`.
- **(D)** The conflict predicate: same issue AND field-set intersection. `field in patch` is a key-presence check — note it would also count a patch field explicitly set to `undefined`. This is the correct *detection*; the flaw is the *resolution* at (E).
- **(E)** Whole-event drop. Remove this line and remote echoes clobber pending local edits (the bug this exists to prevent). Replace `return issues` with "apply only non-conflicting fields" and you fix the lost-`title` case — that's a 3-line change and the single highest-value fix in this file.
- **(F)** Merge is spread, i.e., field-level last-writer-wins with no timestamp comparison — an *older* event arriving late overwrites a newer state. Real systems compare `syncId`/version here; the data for that (`event.syncId`, `state.lastSyncId`) exists and is unused.
