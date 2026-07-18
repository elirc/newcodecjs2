# Planr — Study Syllabus

An ordered path through this codebase for a junior aiming at mid-level. Order is by dependency:
each module assumes the ones before it. Companion docs: `docs/traces/` (flow walkthroughs),
`docs/reference.md` (pattern glossary), `docs/issues/` (your triage exercise — do NOT read
`severity-list.md`).

The whole repo is ~600 lines. Read every line at least once; the syllabus tells you in what order
and what to look for.

---

## Module 1 — Data modeling: the nouns and their claims

**Read**: `src/domain/types.ts` (all), `src/data/seed.ts` (all), then the "Data modeling audit" in
`docs/reference.md`.

**Principle**: a type file is a claim about what states are representable. Every `| null`, every
array-of-ids, every denormalized field is a decision with a query-shape consequence.

Walk each entity and answer: why does `Issue` carry both `workspaceId` and `teamId`
(`types.ts:40-41`)? Why is `labelIds` embedded (`types.ts:49`) instead of a join entity? What
allocates `identifier` (`types.ts:43`) and `WorkspaceEvent.syncId` (`types.ts:122`)? (Trick
questions — nothing does.)

**Self-check**:
1. Which invariant between `workspaceId` and `teamId` is enforced nowhere, and what write could
   violate it?
2. Which two fields exist in the types purely to support features no code implements? (At least:
   `parentIssueId`, `Team.workflowStatuses`, `SavedView` entirely, `Comment` entirely.)
3. What breaks first at 100k issues per workspace given `sortOrder: number` and no pagination?
4. Write the CREATE TABLE for `issue_history` including the index you'd want.

## Module 2 — TypeScript in practice: real vs decorative types

**Read**: `src/domain/workflowRules.ts:3-6,32-41` (discriminated union done right) →
`src/domain/permissions.ts:11-16` (exhaustive `Record` over a union) →
`src/server/routes.ts:6-15,25-26` (zod boundary vs naked `JSON.parse`, twenty lines apart) →
`src/domain/syncEngine.ts:53-65` (`as Partial<Issue>` on network data) →
`src/components/IssueBoard.tsx:7` (`Parameters<typeof …>` derived prop type).
Then the "TypeScript audit" table in `docs/reference.md`.

**Principle**: types flow from the boundary inward. Where data enters (HTTP body, query string,
websocket payload), a type is only as true as the runtime check that establishes it. This repo has
exactly one honest boundary (`issuePatchSchema`) and three dishonest ones.

**Self-check**:
1. For each of the three unvalidated boundaries, what is the first line where a wrong shape causes
   observable misbehavior — and what does it look like (throw? silent no-op? corrupt state)?
2. Why does `actionToEffect` not need a `default` case (`workflowRules.ts:33-40`), and what
   compiler flag makes that guarantee real?
3. Rewrite `IssuePatchOperation` so `rollback` is forced to cover the same keys as `patch`.
4. Write the recursive zod schema for `FilterGroup` (needs `z.lazy`).

## Module 3 — Business logic: invariants and where they're enforced

**Read** (this is the trace sequence from `docs/traces/_index.md`, in study order):
trace 04 (list) → trace 05 (patch — the core; do the Deep Dive slowly) → trace 02 (board move)
→ trace 03 (bulk done) → `src/domain/workflowRules.ts` in full → `src/domain/auditTrail.ts` in
full (dead code that outperforms the live code).

**Principle**: for every domain rule, ask *where* it is enforced — DB constraint, server code, UI,
or nowhere. In this repo the honest answers are "server code" and "nowhere". Make the table:

| Invariant | Enforced at |
|---|---|
| Issues only visible/mutable within their workspace | `routes.ts:24,32` |
| Every user-visible change journaled to history | `routes.ts:38-48` — partially (rule effects: nowhere) |
| Patch fields limited to safe subset | `routes.ts:6-15` |
| Only permitted roles write issues | nowhere (`permissions.ts` never called) |
| Status ∈ team workflow | nowhere |
| sortOrder unique per column | nowhere |
| Rule effects executed exactly once, all kinds | nowhere (`webhookCall` dropped, `routes.ts:51-53`) |

**Self-check**:
1. A rule fires and reassigns an issue. Three things *should* record or announce that; name each
   and its file:line if it existed. What actually happens?
2. Why does `patchIssue` return an object that may differ from the store? Which line diverges?
3. An empty patch `{}` — walk it through `routes.ts:30-56` and list every state change it causes.
4. Two admins patch the same issue's status concurrently. Write down the history rows produced and
   identify the lie in them.

## Module 4 — System design: layers, state, and the missing spine

**Read**: `src/app/page.tsx` (all — note which mutations bypass the server) →
`src/components/*` (how UI state connects) → trace 06 → trace 07 → re-read `codex.md` and score
the codebase against its own six rules.

**Principle**: this app has three write paths (server `patchIssue`, board click, palette bulk) and
only one of them carries the invariants. Architecture is largely the discipline of having *one*
path per concern. Also: the sync protocol exists only as types — server never emits
`WorkspaceEvent`s, client only merges them. A design document written in TypeScript.

What a senior would restructure, in order: (1) all client mutations routed through the
optimistic-op queue → server patch → event broadcast loop; (2) permission + validation middleware
at the handler boundary; (3) error taxonomy; (4) pagination on list.

**Under 10x load**: `listIssues` full-scans and serializes whole workspaces per request
(`routes.ts:23-28`); every keystroke in the palette does an O(n) rebuild
(`CommandPalette.tsx:15-17`); history grows one row per field per patch with no compaction. Name
which one pages you first.

**Self-check**:
1. Draw the intended sync loop (client op → server → event → other clients) and mark which arrows
   exist in code.
2. Which module knows about both the domain and React? Which knows neither? Is dependency direction
   ever violated? (Check: domain files import only from `./types` — verify it.)
3. Where does state live for: issue data, selection, pending ops, sync cursor? Which of these
   survives a refresh? (None — no persistence at all.)
4. `codex.md` rule 6 says enforce authorization in server handlers. Cite the two handlers and
   whether they comply.

## Module 5 — Testing: coverage follows risk, not convenience

**Read**: all three test files (`filterEngine.test.ts`, `syncEngine.test.ts`,
`permissions.test.ts`), then re-read `routes.ts` knowing it has none.

**Principle**: the pyramid here is inverted in an unusual way — decent unit tests on pure leaves,
zero tests on the orchestration trunk, zero integration/component tests. The pure functions were
tested because they were *easy*, not because they were *risky*.

**The 10 highest-value missing tests** (name-only, do not write them):
1. `patchIssue` happy path asserts store, history row, and return value all agree.
2. `patchIssue` with an empty patch writes no history and does not bump `updatedAt` (currently fails).
3. `patchIssue` rejects an actor lacking `issues.write` (currently unimplementable — permissions not wired; the test names the gap).
4. `patchIssue` with a matching `post_to_slack` rule produces an executed webhook effect (currently fails — effect dropped).
5. Two `add_label` rules firing on one patch → both labels present (currently fails — last-writer-wins).
6. `mergeWorkspaceEvent` drops only conflicting *fields*, not the whole event (currently fails).
7. `rollbackPatch` with two overlapping pending ops preserves the later op's fields (currently fails).
8. `listIssues` with malformed `filter` JSON returns a validation error, not a throw (currently fails).
9. `midpoint` exhaustion: assert a rebalance signal (or minimum gap) after N halvings (currently fails — no signal exists).
10. `filterIssues` with empty `or` group matches nothing / empty `and` matches all — pin the vacuous-truth semantics before someone "fixes" them.

**Self-check**:
1. Which of the 10 are unit tests and which need a store fixture? Does any need more than that?
2. `syncEngine.test.ts:6-19` passes. What false confidence does it create about rollback?
3. Why is seed-data-as-fixture (`filterEngine.test.ts:3`) both convenient and a coupling risk?

## Module 6 — Supporting topics as this code demands them

- **Auth**: `permissions.ts` (RBAC table) + the fact that identity is client-asserted
  (`routes.ts:8`). Study question: what is the minimal session abstraction that fixes
  `actorMemberId`, and which function signatures change?
- **Concurrency**: traces 06 and 07 are the curriculum. Then re-read `patchIssue` and find the
  read-modify-write race (`routes.ts:32-36`). What column turns it into compare-and-set?
- **Error handling**: grep for `throw` — three sites, all bare `Error`. Design the taxonomy
  (module 4 asked; now write the four class names and where each is thrown).
- **Performance**: everything is O(n) scans, which is *fine at this size* — the skill is knowing
  the three places that stop being fine first (list endpoint, palette filter, history growth).

---

## After the syllabus

1. Do the triage exercise: read each file in `docs/issues/`, and for every issue write your own
   severity (blocker / major / minor / nit) **with one sentence of reasoning** into a new file
   `docs/issues/NNN-my-triage.md`.
2. Hand that file to the reviewer (PROMPT 2). Results accumulate in `docs/severity-list.md` —
   do not open it before triaging.
3. Log every miss in `docs/mistakes.md` and re-scan this codebase for other instances of the same
   principle.
