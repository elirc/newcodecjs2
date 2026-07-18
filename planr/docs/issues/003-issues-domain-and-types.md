# Issues — Domain modules and types (`src/domain/*`)

Order is randomized. Triage each: assign a severity (blocker / major / minor / nit) and one
sentence of reasoning in your own `NNN-my-triage.md` before consulting the reviewer.

1. **Sort ties** — `src/domain/filterEngine.ts:8-13` — the comparator returns 0 for equal values
   and no secondary key is applied.
2. **Audit builder usage** — `src/domain/auditTrail.ts:15-33` — `buildIssueAuditEvent` and
   `diffIssue` are not imported by any other file.
3. **Trigger value comparison** — `src/domain/workflowRules.ts:25-26` — rule triggers are compared
   with `!==`/`===`, including when the trigger field holds an array or object value.
4. **Permission guard call sites** — `src/domain/permissions.ts:22-30` —
   `requireWorkspacePermission` has no callers outside its test file.
5. **Empty filter groups** — `src/domain/filterEngine.ts:29` — an `and` group with zero predicates
   matches every issue and an `or` group with zero predicates matches none.
6. **History grouping** — `src/domain/types.ts:65-73` — `IssueHistory` has no identifier linking
   the rows produced by a single multi-field patch.
7. **Role lookup on unrecognized values** — `src/domain/permissions.ts:19` —
   `permissionsByRole[member.role]` is indexed without a guard for role strings outside the
   `WorkspaceRole` union.
8. **decodeFilter cast** — `src/domain/filterEngine.ts:20-22` — the parsed JSON is asserted to be
   `FilterGroup` with `as`.
9. **Event payload typing** — `src/domain/types.ts:119-126` — `WorkspaceEvent.type` is a union of
   four literals while `payload` is `Record<string, unknown>` for all of them.
10. **Null dates in sorting** — `src/domain/filterEngine.ts:57` — a null `dueDate` is coerced to
    the empty string inside the comparator.
11. **Label references** — `src/domain/types.ts:49` — `Issue.labelIds` holds ids with no code
    checking them against existing `Label` records.
12. **Scalar `is` with array value** — `src/domain/filterEngine.ts:39` — an `is` predicate whose
    `value` is an array always evaluates false against scalar fields.
13. **Workflow status list** — `src/domain/types.ts:21` — `Team.workflowStatuses` is defined and
    populated in seed data but read by no code.
14. **Diff comparison method** — `src/domain/auditTrail.ts:38` — field equality is determined by
    comparing `JSON.stringify` output.
15. **Unconsumed entities** — `src/domain/types.ts:57-63` and `src/domain/types.ts:103-112` —
    `Comment` and `SavedView` are defined with no code paths that create or read them.
