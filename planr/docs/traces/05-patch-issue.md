# Flow: Patch issue

Entry point:        PATCH /api/issues/:id → `patchIssue` in `src/server/routes.ts:30-56`
Auth/middleware:    None executed. `actorMemberId` arrives in the request body (`routes.ts:8`) — the client asserts its own identity. `requireWorkspacePermission` (`src/domain/permissions.ts:22`) would be the natural guard (`issues.write`) and is never called.
Validation:         `issuePatchSchema` (`routes.ts:6-15`), zod. Accepts: optional `title`, `status` (enum), `priority` (enum), nullable-optional `assigneeMemberId`. Rejected: wrong enum values, missing `workspaceId`/`actorMemberId`, unknown top-level keys are *stripped* (zod default), not rejected.
                    What SHOULD be rejected but isn't: an **empty patch** `{}` (passes; bumps `updatedAt` and writes no history — a phantom update); `title: ""`; `assigneeMemberId` pointing at a member of a different workspace or a nonexistent member; a `status` not in the team's `workflowStatuses` (`types.ts:21` — that field exists precisely to constrain this and is never read anywhere in the repo).
Business logic:     1. Parse body (`routes.ts:31`).
                    2. Find issue by `id` AND `workspaceId` (`routes.ts:32`) — tenancy scoping done right, in the lookup itself.
                    3. Build `updated` = spread patch + fresh `updatedAt` (`routes.ts:35`).
                    4. Replace in store (`routes.ts:36`).
                    5. For each patch entry, append an `IssueHistory` record with old/new values (`routes.ts:38-48`).
                    6. Evaluate workflow rules scoped to the issue's team; apply any `issuePatch` effects to the store (`routes.ts:50-53`).
                    7. Return `updated` (`routes.ts:55`).
                    Invariants that must hold: (a) every user-visible change gets a history record (`codex.md`); (b) the returned issue equals the stored issue; (c) rule effects are themselves recorded. **(b) and (c) are violated** — see Deep Dive.
DB queries:         In-memory. Real equivalents:
                    `SELECT * FROM issues WHERE id = $1 AND workspace_id = $2;`
                    `UPDATE issues SET title = …, status = …, updated_at = now() WHERE id = $1;`
                    `INSERT INTO issue_history (id, issue_id, field, old_value, new_value, actor_member_id, timestamp) VALUES …;` (one per changed field)
                    Crucially there is **no transaction**: steps 4, 5, 6 are separate mutations. In a real DB, a crash between 4 and 5 leaves a change with no history.
Side effects:       - History append (`store.history.push`, `routes.ts:39`).
                    - Workflow rule effects: `issuePatch` effects mutate the store (`routes.ts:52`); `webhookCall` effects (`workflowRules.ts:39`) are **silently discarded** — `patchIssue` destructures only `effect.issuePatch`. A `post_to_slack` rule matches, produces an effect, and nothing sends it.
                    - No `WorkspaceEvent` is emitted, even though the sync engine (flow 07) exists to consume `issue.updated` events. The write path and the sync path are never connected.
Response:           The `updated` object — which may be stale (see Deep Dive). No status-code modeling; errors are thrown `Error`s ("Issue not found", zod errors).
Failure modes:      - Body fails zod → `ZodError` escapes; no 400 mapping.
                    - Issue not found / wrong workspace → thrown `Error` (`routes.ts:33`); indistinguishable from other 500s without an error taxonomy.
                    - Race: two concurrent patches read the same `issue` (`routes.ts:32`), both spread from it, last write wins, and *both* write history with the same `oldValue` — the history log records a state transition that never happened. There is no version column / compare-and-set anywhere.
                    - Patch with a field equal to its current value → spurious history record (no `oldValue !== newValue` check at `routes.ts:38`).
Why it's built this way: The shape — validate, mutate, journal, react — is the right shape; it's the standard "command handler + audit + automation" pipeline. The gaps (no transaction, no permission call, effects half-applied) are exactly what code review should catch. A senior would also route flow 02/03's mutations through this function so there is one write path.
Focus-area notes:   - **Business logic**: the best flow in the repo for invariant-checking practice. List the invariants first, then read the code and check each.
    - **TypeScript**: `field as keyof Issue` (`routes.ts:42`) — a cast that is *currently* safe (patch keys are a subset of Issue keys) but nothing keeps it safe when the schema grows. Also `IssueHistory.oldValue/newValue: unknown` (`types.ts:69-70`) — honest typing of a heterogeneous log.
    - **Testing**: `routes.ts` has **no test file at all**. The riskiest function in the repo is untested; `bookingService.test.ts` in the sibling bookr project shows what such a test looks like.
    - **Data modeling**: history is an event log keyed by `field` — one row per changed field per patch, no grouping key. Ask: how would you reconstruct "the patch of 12:01" from this table? (You can't — no `traceId`/`batchId`; compare `auditTrail.ts:10` which *does* have `traceId` and is never used.)

## Deep Dive

```ts
// src/server/routes.ts:30-56
export function patchIssue(store: PlanrStore, issueId: string, body: unknown): Issue {
  const input = issuePatchSchema.parse(body);                                   // (A)
  const issue = store.issues.find((candidate) =>
    candidate.id === issueId && candidate.workspaceId === input.workspaceId);   // (B)
  if (!issue) throw new Error("Issue not found");

  const updated: Issue = { ...issue, ...input.patch, updatedAt: new Date().toISOString() }; // (C)
  store.issues = store.issues.map((candidate) => (candidate.id === issueId ? updated : candidate));

  for (const [field, newValue] of Object.entries(input.patch)) {                // (D)
    store.history.push({
      id: crypto.randomUUID(),
      issueId,
      field: field as keyof Issue,                                              // (E)
      oldValue: issue[field as keyof Issue],
      newValue,
      actorMemberId: input.actorMemberId,
      timestamp: updated.updatedAt
    });
  }

  const effects = evaluateRules(issue, updated, store.rules.filter((rule) => rule.teamId === updated.teamId)); // (F)
  for (const effect of effects) {
    if (effect.issuePatch) store.issues = store.issues.map((candidate) =>
      candidate.id === issueId ? { ...candidate, ...effect.issuePatch } : candidate);  // (G)
  }

  return updated;                                                               // (H)
}
```

- **(A)** The only real validation boundary in the repo. `body: unknown` → parsed value. Contrast with `listIssues` one function up. Note zod *strips* unknown keys by default; `.strict()` would reject them.
- **(B)** Tenancy in the lookup predicate — the find can't return a foreign-workspace issue, so no later check is needed. This is the pattern `codex.md` mandates ("Treat `workspaceId` as mandatory on every server-side read and write") and the one place it's followed.
- **(C)** `input.patch` may contain keys with `undefined`? No — zod `.optional()` means *absent keys are absent* after parse, so the spread is safe. But: an *empty* patch reaches here, producing a new `updatedAt` with zero history rows — a write with no story. Guard missing.
- **(D)** History derived from the *patch object*, not from an old/new diff. Consequence: patching `status` to its current value writes a history row recording a non-change. `auditTrail.ts:35-43` (`diffIssue`) does the diff-based version correctly — and is dead code.
- **(E)** The cast is load-bearing: `Object.entries` widens keys to `string`, and `IssueHistory.field: keyof Issue` (`types.ts:68`) demands narrower. Safe today because every schema key is an `Issue` key; nothing but discipline keeps it that way.
- **(F)** Rules are evaluated against `(issue, updated)` — before/after of the *user's* patch. Rule effects applied at **(G)** do NOT re-trigger evaluation, so rules can't cascade or loop. That's a defensible design decision (Linear does bounded cascades) — but it's implicit, not documented or tested.
- **(G)** Three separate problems in one line:
    1. Effects mutate the store **without history records** — invariant (a) broken for automation. `auditTrail.ts:7` even defines an `"automation.executed"` action for this; never used.
    2. Each effect's patch was computed from `updated` (see `actionToEffect(after, …)` at `workflowRules.ts:28,32`). Two `add_label` rules firing together each compute `labelIds` from the same base (`workflowRules.ts:37`), so the second `map` at (G) overwrites the first label — **last-writer-wins between rules**, first label silently lost.
    3. `webhookCall` effects are dropped: the `if (effect.issuePatch)` guard has no `else`.
- **(H)** Returns `updated` — the pre-effects snapshot. If a rule fired at (G), the store now holds a *different* object than the one returned. The client renders state the server no longer has. Invariant (b) broken.

**What breaks if you reorder:** move (F)/(G) above (D) and history would record rule effects mixed into the user's patch under the user's identity — worse. Move (C)'s store write after (D) and a crash mid-history leaves history *ahead* of state instead of behind it. The current order (mutate → journal → react) at least fails in the least-lying direction.
