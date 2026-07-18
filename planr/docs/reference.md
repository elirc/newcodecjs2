# Planr — Pattern Reference

A glossary of the patterns actually used (or conspicuously absent) in this repo. Every entry points
at real lines. Read alongside `docs/traces/`.

---

## 1. Shared query engine (one filter, many consumers)

- **What**: `filterIssues`/`sortIssues` (`src/domain/filterEngine.ts:3-14`) are the single source of
  filtering truth, consumed by the server handler (`src/server/routes.ts:27`), the board
  (`src/components/IssueBoard.tsx:14`), and the list (`src/components/IssueList.tsx:14`).
- **Why**: board and list must agree on what "matches the current view" means; duplicating the
  predicate logic would let them drift.
- **Classic junior mistake**: reimplementing "just a quick filter" inside a component, which is
  exactly what `CommandPalette.tsx:15-17` then did anyway for search.
- **Exercise (system design)**: the server and client run the *same* filter code on the same data
  shapes. What has to change about this design the day filtering moves into SQL?

## 2. Recursive composite filters (interpreter pattern)

- **What**: `FilterGroup` nests groups and predicates (`src/domain/types.ts:98-101`);
  `evaluateGroup` recurses (`filterEngine.ts:24-30`).
- **Why**: arbitrary and/or trees without a query language.
- **Classic junior mistake**: forgetting the empty-group case. Here, an empty `and` group returns
  `true` for every issue (`[].every` is vacuously true) — the default filter in
  `src/app/page.tsx:10` relies on this.
- **Exercise (business logic)**: what does an empty `or` group match? (Nothing — `[].some` is
  false.) Is that asymmetry intended? Where would you document it?

## 3. Fractional indexing for ordering

- **What**: `midpoint` (`src/domain/syncEngine.ts:67-72`) computes a `sortOrder` between two
  neighbors; used by the board move (`IssueBoard.tsx:32-34`).
- **Why**: reorder = one row updated, not a renumbering of the whole column.
- **Classic junior mistake**: not knowing floats exhaust — repeated midpoints between the same pair
  converge until values collide (~50 halvings), and no rebalancer exists here.
- **Exercise (data modeling)**: redesign `sortOrder` as a lexicographic string key. What DB index
  and uniqueness constraint would you add?

## 4. Optimistic mutations with explicit rollback

- **What**: operation objects carry both `patch` and `rollback` (`syncEngine.ts:5-12`); apply/ack/
  rollback are pure functions (`syncEngine.ts:36-51`).
- **Why**: keyboard-first UI wants zero-latency writes (`codex.md`: "Prefer optimistic updates with
  explicit rollback functions").
- **Classic junior mistake**: assuming rollback of op N is safe while op N+1 is pending — the blind
  snapshot re-apply clobbers later ops (see trace 06).
- **Exercise (business logic)**: write the invariant that would make `rollbackPatch` always safe,
  then find the function where it should be enforced.

## 5. Event-sourced-ish history (append-only journal)

- **What**: every patch appends `IssueHistory` rows (`routes.ts:38-48`); the type is
  `types.ts:65-73`.
- **Why**: `codex.md`: "Model user-visible changes as append-only IssueHistory records."
- **Classic junior mistake**: journaling from the *request* instead of the *diff* — here a no-op
  patch writes a history row, and workflow-rule mutations (`routes.ts:52`) write none. Two
  violations of the same principle in one function.
- **Exercise (testing)**: name the two tests that would have caught both violations.

## 6. Rules engine (trigger → effect, no cascade)

- **What**: `evaluateRules` fires when a field *changed to* a target value (`workflowRules.ts:22-30`);
  actions become data (`WorkflowEffect`), not side effects (`workflowRules.ts:32-41`).
- **Why**: effects-as-data keeps the engine pure and testable; the caller decides what to execute.
- **Classic junior mistake**: the caller executing only *some* effect kinds — `routes.ts:51-53`
  applies `issuePatch` and silently drops `webhookCall`.
- **Exercise (system design)**: rule effects don't re-trigger rules (no cascade). Argue for and
  against; what guard would a cascading version need? (Loop cap / seen-set.)

## 7. Role → permission mapping (RBAC lookup table)

- **What**: `permissionsByRole` (`src/domain/permissions.ts:11-16`), checked by `can` and
  `requireWorkspacePermission` (`permissions.ts:18-30`).
- **Why**: additive permission sets are easier to audit than scattered `if (role === "admin")`.
- **Conspicuously absent**: neither route handler calls it. Authorization exists as a library, not
  as a boundary. `codex.md` explicitly demands enforcement "in server handlers".
- **Classic junior mistake**: writing the permission system and forgetting to wire it — coverage of
  the *module* (permissions.test.ts) creates false confidence about the *system*.
- **Exercise (testing)**: what test would fail today because `patchIssue` skips permission checks?
  Write its `expect` line.

## 8. Tenancy scoping in the query predicate

- **What**: lookups filter by `workspaceId` at the data-access point (`routes.ts:24`, `routes.ts:32`).
- **Why**: scoping at the lowest layer means no code above it can forget.
- **Classic junior mistake**: trusting the *claimed* workspace — `workspaceId` and `actorMemberId`
  both come from the request body (`routes.ts:7-8`) with no session to verify against.
- **Exercise (system design)**: where would authenticated identity enter this system, and which of
  the two body fields would survive that refactor? (Neither.)

## 9. Validation at the boundary — half applied

- **What**: zod schema for the patch body (`routes.ts:6-15`) — the right pattern; raw `JSON.parse`
  for list query params (`routes.ts:25-26`) — the same boundary, unguarded.
- **Why the split exists**: no reason; it's inconsistency, and it's instructive that both live 20
  lines apart.
- **Classic junior mistake**: validating "the body" but not query strings, headers, or event
  payloads (`syncEngine.ts:56-57` is the third unguarded boundary).
- **Exercise (TypeScript)**: write the zod schema for `FilterGroup`. It's recursive — you'll need
  `z.lazy()`. That's the exercise.

## 10. Error handling strategy — conspicuously absent

- **What**: two thrown bare `Error`s (`routes.ts:33`, `permissions.ts:24,28`) and zod's own throws.
  No error types, no status-code mapping, no try/catch anywhere in `src/`.
- **Classic junior mistake**: `throw new Error(string)` everywhere, then discovering the HTTP layer
  can't distinguish 400 from 403 from 404 from 500 without string-matching messages.
- **Exercise (system design)**: design the minimal error taxonomy this repo needs (hint: you've
  seen `NotFound`, `Forbidden`, `ValidationFailed` in the traces).

## 11. Audit trail — built and never wired

- **What**: `buildIssueAuditEvent` + `diffIssue` (`src/domain/auditTrail.ts:15-43`) produce proper
  diff-based audit events with `traceId`. **No file imports it.**
- **Why it matters**: it does journaling *better* than the live code path (diff-based, so no
  spurious rows) — the repo contains its own fix as dead code.
- **Exercise (business logic)**: `diffIssue` compares via `JSON.stringify` (`auditTrail.ts:38`).
  Find a pair of equal values it reports as different. (Key order in `description` objects.)

## 12. Pagination — conspicuously absent

- **What**: `listIssues` returns the entire filtered set (`routes.ts:27`). No limit, cursor, or
  offset anywhere. Compare payr's `cursorPagination.ts` (sibling project) for the implemented version.
- **Exercise (data modeling)**: given sort by `updatedAt desc`, design the cursor. Why is
  `(updatedAt, id)` needed rather than `updatedAt` alone? (Ties.)

## 13. Test structure

- **What**: vitest, colocated `*.test.ts` next to sources (`filterEngine.test.ts`,
  `syncEngine.test.ts`, `permissions.test.ts`), seed fixtures imported as data
  (`filterEngine.test.ts:3`).
- **What's tested**: pure domain functions, happy paths only.
- **What's not**: `routes.ts` (the only file with multi-step logic), `workflowRules.ts`,
  `auditTrail.ts`, `mergeWorkspaceEvent`, every component.
- **Classic junior mistake**: coverage follows testability instead of risk — the pure easy
  functions get tests, the dangerous orchestration doesn't.
- **Exercise (testing)**: order the untested files by expected-bug-cost. Justify in one sentence each.

---

## TypeScript audit

Where the types genuinely constrain behavior:

| Site | Why it's real |
|------|---------------|
| `types.ts:3-6` string-literal unions (`WorkspaceRole`, `IssueStatus`, `IssuePriority`, …) | exhaustive `switch`/`Record` checks downstream actually fire — e.g. `permissionsByRole` (`permissions.ts:11`) must cover every role or it won't compile |
| `RuleAction` discriminated union (`workflowRules.ts:3-6`) + `switch` in `actionToEffect` (`workflowRules.ts:33-40`) | adding a fourth action type is a compile error until handled — the repo's best TS pattern |
| `FilterPredicate.field` literal union (`types.ts:93`) | prevents filtering on arbitrary keys — the filter engine can only read fields the type names |
| `issuePatchSchema` (`routes.ts:6-15`) | the one place a runtime boundary and a static type actually meet |
| `Parameters<typeof filterIssues>[1]` (`IssueBoard.tsx:7`) | derived type — the prop can't drift from the engine's signature |

Where the types are decorative:

| Site | The hole |
|------|----------|
| `routes.ts:25-26` | `JSON.parse` → `any` flows into `filterIssues`/`sortIssues`; compiles, unvalidated |
| `filterEngine.ts:21` (`decodeFilter`) | `as FilterGroup` on parsed JSON — a cast pretending to be validation |
| `syncEngine.ts:57` | `event.payload.patch as Partial<Issue>` — network data cast, never checked |
| `types.ts:124` (`WorkspaceEvent.payload: Record<string, unknown>`) | the event union discriminates `type` but not `payload` — should be a discriminated union so each event type carries its own payload shape |
| `routes.ts:42-43` | `field as keyof Issue` twice — safe by coincidence of schema ⊂ Issue, unguarded |
| `types.ts:35` (`RichTextDocument.content: unknown[]`) | honest but unusable — nothing can safely read a document |
| `types.ts:12` (`Workspace.settings: Record<string, unknown>`) | settings bag with no schema; every consumer will cast |
| `syncEngine.ts:10-11` | `patch`/`rollback` both `Partial<Issue>` — the type can't say "same keys"; a generic `Pick<Issue, K>` pair could |

## Data modeling audit

There is no SQL schema — entities live in `src/domain/types.ts` and rows in `src/data/seed.ts`. The
implied relational model:

```
workspaces(id PK, name, slug, settings jsonb)
members(id PK, user_id, workspace_id FK→workspaces, role, display_name)
teams(id PK, workspace_id FK→workspaces, name, prefix, icon, workflow_statuses text[])
projects(id PK, team_id FK→teams, name, status, lead_member_id FK→members NULL, target_date NULL)
issues(id PK, workspace_id FK→workspaces, team_id FK→teams, project_id FK→projects NULL,
       identifier, title, description jsonb, status, priority,
       assignee_member_id FK→members NULL, label_ids ???, due_date NULL, estimate NULL,
       sort_order float, parent_issue_id FK→issues NULL, updated_at)
comments(id PK, issue_id FK→issues, author_member_id FK→members, body jsonb, created_at)
issue_history(id PK, issue_id FK→issues, field, old_value jsonb, new_value jsonb,
              actor_member_id FK→members, timestamp)
labels(id PK, workspace_id FK→workspaces, name, color)
saved_views(id PK, workspace_id FK, team_id FK NULL, owner_member_id FK, name, shared bool,
            filter jsonb, sort jsonb)
workspace_events(id PK, workspace_id FK, sync_id bigint, type, payload jsonb, created_at)
```

**Relationship choices worth studying**

- `Issue.workspaceId` AND `Issue.teamId` (`types.ts:40-41`): denormalized — workspace is derivable
  via team. Deliberate and good: every tenancy check hits the issue row directly (`routes.ts:24,32`)
  without a join. The cost: nothing prevents an issue whose `teamId` belongs to a different
  workspace than its `workspaceId`. That consistency rule is enforced nowhere.
- `Issue.labelIds: ID[]` (`types.ts:49`): an embedded array instead of an `issue_labels` join table.
  Makes "labels of an issue" free and "issues with label X" a full scan (`filterEngine.ts:43`). In
  SQL you'd need a GIN index on `label_ids` or the join table. Also: no referential integrity — a
  deleted label leaves dangling ids.
- `Issue.identifier` (`types.ts:43`, e.g. "ENG-1"): derived data (team prefix + sequence) stored as
  a plain string. Nothing allocates it (`patchIssue` can't create issues), and no uniqueness
  constraint exists. Ask: where does the per-team counter live under concurrent creates? (Nowhere;
  it's the classic sequence-allocation problem this repo never faces because create isn't implemented.)
- `parentIssueId` self-reference (`types.ts:53`): sub-issues modeled, never used — no cycle guard,
  no cascade semantics on parent completion.
- `IssueHistory.field: keyof Issue` (`types.ts:68`): one row per field change, no batch/trace id to
  group a logical patch — contrast `ProductAuditEvent.traceId` + whole-patch `diff`
  (`auditTrail.ts:10-11`), the unused better design.
- `WorkspaceEvent.syncId: number` (`types.ts:122`): a per-workspace monotonic cursor — the right
  design for resumable sync (`SyncState.lastSyncId`, `syncEngine.ts:15`) — with no allocator
  anywhere. Under concurrent writers this needs a DB sequence or a single-writer log.

**Missing constraints and indexes** (if this were a real DB)

- Unique: `issues(identifier)` per team; `members(user_id, workspace_id)`; `labels(workspace_id, name)`.
- Check: `issues.status` ∈ team's `workflow_statuses` (the field exists at `types.ts:21` and is
  never read); `sort_order` uniqueness per (team, status) column — or accept ties and add a
  deterministic tiebreak in `sortIssues` (`filterEngine.ts:8-13` currently has none, so ties render
  in array order).
- Indexes the current queries want: `issues(workspace_id)` (`routes.ts:24`),
  `issues(workspace_id, updated_at desc)` (list view sort), `issue_history(issue_id, timestamp)`,
  `workspace_events(workspace_id, sync_id)` (resumable sync).

**Easy vs painful queries under this model**

- Easy: everything about one issue (fully embedded); all issues in a workspace (one predicate).
- Painful: "issues where label X" at scale (array scan); "history of what rule R did" (rule
  effects aren't journaled at all); "issues in a project across teams" (project→team→workspace
  chain with the denormalized workspaceId needing trust); any aggregate over `settings`/`description`
  (opaque jsonb).
