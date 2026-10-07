# Planr Engineering Conventions

These are the rules Planr code is supposed to follow. Each one is checked against the code below. Paths are relative to `planr/`.

- Use TypeScript strict mode.
- Treat `workspaceId` as mandatory on every server-side read and write.
- Keep board and list views powered by the same filter engine.
- Model user-visible changes as append-only `IssueHistory` records.
- Prefer optimistic updates with explicit rollback functions.
- Do not hide authorization inside UI components; enforce it in server handlers.

## Where each convention stands in the code

| Convention | Status | Evidence |
| --- | --- | --- |
| Strict mode | Followed | `tsconfig.json` sets `"strict": true`. |
| `workspaceId` on every server read/write | Present, but untrusted | `listIssues` filters by `request.workspaceId` (`src/server/routes.ts:24`), and `patchIssue` matches on it (`routes.ts:32`). The value, along with `actorMemberId`, comes from the request body (`routes.ts:6-8`), not from a session. |
| One filter engine for board and list | Followed | Both views call `sortIssues(filterIssues(...))` (`src/components/IssueBoard.tsx:14`, `src/components/IssueList.tsx:14`). Edge case: a group with `combinator: "or"` and no predicates matches nothing, because `[].some()` is false (`src/domain/filterEngine.ts:29`). |
| Append-only `IssueHistory` | Partly | `patchIssue` pushes one history row per patched field (`routes.ts:38-48`), even when the value did not change. Rule effects applied afterwards (`routes.ts:50-53`) write no history, and they are missing from the returned `updated` issue. `buildIssueAuditEvent` (`src/domain/auditTrail.ts:15-33`) is never called. |
| Optimistic updates with rollback | Domain only | `createIssuePatchOperation`, `applyOptimisticPatch`, `rollbackPatch`, and `acknowledgeOperation` are in `src/domain/syncEngine.ts:19-51`. The page's `patchIssue` is a plain `setIssues` call with no operation queue and no rollback (`src/app/page.tsx:18-20`). `mergeWorkspaceEvent` (`syncEngine.ts:53-65`) never compares `event.syncId` with `state.lastSyncId`, so a stale event can overwrite newer data. |
| Authorization in server handlers | **Not done** | `requireWorkspacePermission` (`src/domain/permissions.ts:22-30`) is never called from `routes.ts`. Any caller can patch any issue as long as it knows the `workspaceId`. |

## Exercises

No install is needed. The domain modules (`filterEngine.ts`, `syncEngine.ts`, `permissions.ts`, `workflowRules.ts`, `auditTrail.ts`) and `data/seed.ts` have only `import type` lines, so they load in Node 22.6+ with `--experimental-strip-types`. `routes.ts` imports `zod` and needs a full install. Run the commands from `planr/`.

1. **Enforce permissions in `patchIssue`.**
   Goal: resolve the acting `Member` from server-side context, not from the request body, and call `requireWorkspacePermission(member, workspaceId, "issues.write")` before any lookup.
   **Check:** `grep -n "requireWorkspacePermission" src/server/routes.ts` prints nothing today. After your change it shows the call, and `actorMemberId` is gone from `issuePatchSchema`.

2. **Reject stale sync events.**
   Goal: in `mergeWorkspaceEvent`, ignore any event whose `syncId` is less than or equal to `state.lastSyncId`.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {mergeWorkspaceEvent}=await import('./src/domain/syncEngine.ts');const {issues}=await import('./src/data/seed.ts');const out=mergeWorkspaceEvent(issues,{id:'e',workspaceId:issues[0].workspaceId,syncId:5,type:'issue.updated',payload:{issueId:issues[0].id,patch:{title:'STALE'}},createdAt:'t'},{lastSyncId:10,pending:[]});console.log(out[0].title)"` prints `STALE` today. After your fix, it prints the seed title.

3. **Pin down the empty-group rule.**
   Goal: decide whether an empty `or` group should mean "match all", the way an empty `and` already does, or should be rejected at save time. Then encode that decision in `evaluateGroup`.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {filterIssues}=await import('./src/domain/filterEngine.ts');const {issues}=await import('./src/data/seed.ts');console.log(filterIssues(issues,{combinator:'and',predicates:[]}).length,filterIssues(issues,{combinator:'or',predicates:[]}).length)"` prints `2 0` today.

4. **Record automation changes in history.**
   Goal: in `patchIssue`, write `IssueHistory` rows for each `effect.issuePatch` field, skip rows where the old and new values are equal, and return the issue after the effects have been applied.
   **Check:** reading `routes.ts:38-55` after your change, every write to `store.issues` is followed by a history push, and the `return` uses the final state.

5. **Route the board through the sync engine.**
   Goal: make `page.tsx`'s `patchIssue` build an operation with `createIssuePatchOperation`, apply it optimistically, and call `rollbackPatch` when a simulated server call rejects.
   **Check:** `grep -rn "createIssuePatchOperation\|rollbackPatch" src/app src/components` prints nothing today.
