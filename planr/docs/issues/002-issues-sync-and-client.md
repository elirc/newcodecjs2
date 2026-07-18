# Issues — Sync engine and client (`src/domain/syncEngine.ts`, `src/app`, `src/components`)

Order is randomized. Triage each: assign a severity (blocker / major / minor / nit) and one
sentence of reasoning in your own `NNN-my-triage.md` before consulting the reviewer.

1. **Selection state after bulk action** — `src/app/page.tsx:51-54` — `selectedIssueIds` retains
   its contents after the bulk status change completes.
2. **Midpoint value for an empty column** — `src/domain/syncEngine.ts:68` with
   `src/data/seed.ts:48` — `midpoint(null, null)` returns 1000, the same `sortOrder` as `iss_1`.
3. **Event payload cast** — `src/domain/syncEngine.ts:57` — `event.payload.patch` is cast to
   `Partial<Issue>` and spread into issue objects without a runtime check.
4. **Rollback with overlapping pending operations** — `src/domain/syncEngine.ts:42-44` — rolling
   back an operation re-applies its snapshot even when a later pending operation has patched the
   same fields.
5. **Client-side mutations and the server path** — `src/app/page.tsx:18-20` and
   `src/app/page.tsx:52` — board moves and bulk status changes update React state directly and do
   not pass through `patchIssue`.
6. **updatedAt after bulk done** — `src/app/page.tsx:52` — issues moved to done keep their prior
   `updatedAt` while the list below sorts by `updatedAt`.
7. **Conflict handling granularity** — `src/domain/syncEngine.ts:58-62` — when any field of a
   remote patch overlaps a pending operation, the entire event is skipped, including
   non-overlapping fields.
8. **Sync cursor on merge** — `src/domain/syncEngine.ts:53-65` — `mergeWorkspaceEvent` receives
   `state` but never updates `state.lastSyncId`, including for events it applies or skips.
9. **Timestamp source in optimistic patches** — `src/domain/syncEngine.ts:38` — `updatedAt` is set
   from `operation.clientCreatedAt`, which defaults to the client's clock
   (`src/domain/syncEngine.ts:29`).
10. **Board click ordering math** — `src/components/IssueBoard.tsx:32-34` — the clicked card's new
    `sortOrder` is computed from its own current neighbors, producing a changed value at an
    unchanged position.
11. **Event types other than issue.updated** — `src/domain/syncEngine.ts:54` — `issue.created`,
    `issue.deleted`, and `presence.changed` events (declared at `src/domain/types.ts:123`) return
    the issue list unchanged.
12. **updatedAt after rollback** — `src/domain/syncEngine.ts:36-44` — `applyOptimisticPatch`
    overwrites `updatedAt` but `rollbackPatch` restores only the keys present in
    `operation.rollback`.
13. **Missing issueId in event payload** — `src/domain/syncEngine.ts:56` — an absent
    `payload.issueId` becomes the string `"undefined"` and the merge proceeds as a no-op.
14. **Failed status of mutations** — `src/domain/syncEngine.ts:3` — `MutationStatus` includes
    `"failed"`, and no code path assigns or reads that value.
15. **Repeated midpoint insertion** — `src/domain/syncEngine.ts:71` — inserting repeatedly between
    the same two neighbors halves the interval each time and no code path renumbers a column.
