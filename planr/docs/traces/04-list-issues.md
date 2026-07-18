# Flow: List issues

Entry point:        GET /api/issues?workspaceId=…&filter=…&sort=… → `listIssues` in `src/server/routes.ts:23-28` (route sketch; no actual HTTP wiring exists)
Auth/middleware:    None. `requireWorkspacePermission` exists (`src/domain/permissions.ts:22-30`) and is never called. The caller-supplied `workspaceId` is trusted as the tenancy boundary.
Validation:         None for `filter` and `sort`. `routes.ts:25-26` runs raw `JSON.parse` on both query strings — no zod schema, no try/catch, no shape check. What SHOULD be rejected but isn't: malformed JSON (currently throws `SyntaxError` → unhandled → 500), structurally valid JSON that isn't a `FilterGroup` (currently flows into `filterIssues` and fails or misfilters at runtime), a `sort.field` outside the four allowed values (returns `undefined` from `sortableValue`, silently coerced by `?? ""` at `filterEngine.ts:57`).
Business logic:     1. Scope to workspace: `store.issues.filter(issue => issue.workspaceId === request.workspaceId)` (`routes.ts:24`). This is the only tenancy enforcement in the flow.
                    2. Parse filter and sort from strings (`routes.ts:25-26`).
                    3. `filterIssues` — recursive group evaluation, and/or combinators (`src/domain/filterEngine.ts:24-30`), per-predicate operators (`filterEngine.ts:32-49`).
                    4. `sortIssues` — copy + comparator; priority sorts by rank map, not alphabetically (`filterEngine.ts:51-58`).
                    Invariant: results must never include another workspace's issues. Holds only if the caller-provided `workspaceId` is authenticated — which nothing here does.
DB queries:         None (in-memory). The equivalent SQL for the scoping step:
                    `SELECT * FROM issues WHERE workspace_id = $1;`
                    The filter tree would compile to a WHERE clause, e.g. the seed test's filter (`filterEngine.test.ts:7-14`) is:
                    `SELECT * FROM issues WHERE workspace_id = $1 AND status = 'todo' AND label_ids @> ARRAY['lbl_bug'] ORDER BY updated_at DESC;`
                    Note what the in-memory version hides: no LIMIT/OFFSET — there is **no pagination anywhere** in this flow.
Side effects:       None.
Response:           `Issue[]` (full objects, including `description`). No envelope, no total count, no cursor.
Failure modes:      - Malformed `filter`/`sort` JSON → `SyntaxError` escapes the handler. Nothing catches it.
                    - Filter referencing a field outside the `FilterPredicate` union → `issue[predicate.field]` is `undefined`, predicates silently evaluate false-ish; the caller gets a wrong answer instead of a 400.
                    - Unknown `workspaceId` → empty array (indistinguishable from an empty workspace — arguably fine, but means no 403/404 signal).
                    - 10k issues → full scan + full sort + full serialization per request.
Why it's built this way: The domain functions (`filterIssues`/`sortIssues`) are shared verbatim by the board and list components — that's the repo's best design decision (one filter engine, three consumers: `routes.ts:27`, `IssueBoard.tsx:14`, `IssueList.tsx:14`). The handler around them is a sketch: a senior would wrap the two parses in a zod schema (the repo already imports zod one line up for `issuePatchSchema`!) and return 400 on failure.
Focus-area notes:   - **TypeScript**: `JSON.parse` returns `any`, so `filterIssues(scoped, filter)` type-checks even though `filter` is unvalidated — the compiler is satisfied and the program is not safe. This is the repo's clearest example of decorative typing. Compare with `issuePatchSchema.parse` (`routes.ts:31`) three lines below, which does it right.
    - **Business logic**: the and/or recursion at `filterEngine.ts:24-30` is worth hand-simulating with a nested group.
    - **Testing**: `filterEngine.test.ts` covers two happy paths; no test feeds a malformed group, an empty predicate list (empty `and` → `every` on `[]` → **true**, i.e., matches everything — is that intended?), or a mixed-type `before`/`after` comparison.

## Deep Dive

```ts
// src/server/routes.ts:23-28
export function listIssues(store: PlanrStore, request: { workspaceId: string; filter: string; sort: string }) {
  const scoped = store.issues.filter((issue) => issue.workspaceId === request.workspaceId);
  const filter = JSON.parse(request.filter);   // (A)
  const sort = JSON.parse(request.sort);       // (B)
  return sortIssues(filterIssues(scoped, filter), sort);  // (C)
}
```

- **Line 24 (scoping)**: the tenancy invariant. Remove it and every caller sees every workspace's issues. Note it runs *before* filtering — the untrusted filter can never widen the set beyond the workspace. Reordering scoping after filtering would still be correct here, but scoping-first is the defensive habit: the untrusted input operates on pre-narrowed data.
- **(A)/(B)**: both are `any`. Neither zod (imported at line 1) nor `decodeFilter` (`filterEngine.ts:20-22` — which at least centralizes the cast) is used. If you delete `(A)` and pass the raw string, TypeScript *still doesn't complain at the call site* in some configurations because `any` infects the expression — try it.
- **(C)**: `filterIssues` before `sortIssues` — cheap set reduction before the O(n log n) sort. Reversing them is correct but wasted work.

```ts
// src/domain/filterEngine.ts:32-49 — the predicate evaluator
switch (predicate.operator) {
  case "is":
    return Array.isArray(fieldValue)
      ? fieldValue.some((value) => asArray(predicate.value).includes(value))  // (D)
      : fieldValue === predicate.value;                                       // (E)
  case "is_not":
    return !evaluatePredicate(issue, { ...predicate, operator: "is" });       // (F)
  ...
}
```

- **(D)**: `is` on an array field (`labelIds`) means *intersects*, not *equals* — a semantic decision hidden in an implementation branch. `contains` (`filterEngine.ts:43`) is then redundant with `is` for array fields: same `some/includes` shape.
- **(E)**: `fieldValue === predicate.value` — works for `dueDate is null` because `null === null`. Breaks silently if a caller sends `value: ["todo"]` for a scalar field (array !== string, always false).
- **(F)**: negation by delegation — elegant, and it means any bug in `is` is automatically mirrored in `is_not`. One invariant, one implementation.
