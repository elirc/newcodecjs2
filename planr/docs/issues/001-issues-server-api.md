# Issues — Server API (`src/server/routes.ts` and what it calls)

Order is randomized. Triage each: assign a severity (blocker / major / minor / nit) and one
sentence of reasoning in your own `NNN-my-triage.md` before consulting the reviewer.

1. **Return value versus stored state after rule effects** — `src/server/routes.ts:55` — the
   function returns the `updated` object constructed at line 35 while lines 51-53 may have written
   a further-modified object into the store.
2. **History rows for unchanged values** — `src/server/routes.ts:38-48` — a history record is
   appended for each key in the patch without comparing the new value to the current value.
3. **Sort parameter parsing** — `src/server/routes.ts:26` — the `sort` query string is passed to
   `JSON.parse` and the result is used without a schema check.
4. **Assignee reference** — `src/server/routes.ts:13` — `assigneeMemberId` accepts any string or
   null and is not compared against the workspace's member list.
5. **Empty patch behavior** — `src/server/routes.ts:31-36` — a body whose `patch` is `{}` passes
   validation, replaces the issue with a new `updatedAt`, and appends no history.
6. **Webhook effects** — `src/server/routes.ts:51-53` — the loop over rule effects reads only
   `effect.issuePatch`; effects carrying `webhookCall` are not acted on.
7. **Permission check in listIssues** — `src/server/routes.ts:23-28` — the handler does not call
   `can` or `requireWorkspacePermission` before returning issues.
8. **Actor identity source** — `src/server/routes.ts:8` — `actorMemberId` is read from the request
   body.
9. **Multiple add_label rules on one patch** — `src/server/routes.ts:51-53` with
   `src/domain/workflowRules.ts:37` — each effect's `labelIds` is computed from the same pre-effect
   snapshot, and effects are applied to the store sequentially.
10. **Status values versus team workflow** — `src/server/routes.ts:11` — the accepted `status`
    enum is the global list; `Team.workflowStatuses` (`src/domain/types.ts:21`) is not consulted.
11. **History for rule-driven changes** — `src/server/routes.ts:52` — store mutations caused by
    workflow rule effects do not append `IssueHistory` records.
12. **Filter parameter parsing** — `src/server/routes.ts:25` — the `filter` query string is passed
    to `JSON.parse` and the result is used without a schema check.
13. **Result set size** — `src/server/routes.ts:27` — the handler returns every matching issue;
    there is no limit, cursor, or offset parameter.
14. **Error signaling** — `src/server/routes.ts:33` — lookup failure throws `new Error("Issue not
    found")`; validation failures throw `ZodError`; the handler exposes no mapping to response
    status codes.
15. **Permission check in patchIssue** — `src/server/routes.ts:30-56` — the handler performs no
    role or permission check before mutating the issue.
