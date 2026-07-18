# Blockr — Study Syllabus

Ordered by dependency. Companions: `docs/traces/`, `docs/reference.md`, `docs/issues/` (triage
exercise — do NOT read `severity-list.md`).

Blockr's curriculum in one line: **trees are invariants wearing a data structure — ordering,
acyclicity, tenancy, and access all live or die on write-path discipline.**

---

## Module 1 — Data modeling: trees in flat storage

**Read**: `src/domain/types.ts` (all) → `src/data/seed.ts` → the "Data modeling audit" in
`docs/reference.md`.

**Principle**: a parent-pointer column is the cheapest tree and the most expensive everything-else.
Every recursive walk in this repo (`permissions.ts:30`, `pageLifecycle.ts:13`, `blockTree.ts:25`)
is the price of that choice.

**Self-check**:
1. Why do blocks carry both `pageId` and `parentBlockId`, and what consistency rule does that
   denormalization create? Where can it be violated today?
2. `propertyValues` keyed by property name — walk through "rename Status → State" end to end.
3. Which correlation in `Permission` can the current type not express, and what union fixes it?
4. Seed check: `entries[0].pageId` is `"pg_task_1"` (`seed.ts:26`) — does that page exist? What
   does that tell you about fixture hygiene?

## Module 2 — TypeScript in practice

**Read**: `src/server/routes.ts:9,43` (the `as Block["type"]` laundering) →
`src/domain/types.ts:52-59` (the untyped content bag) → `src/domain/searchIndex.ts:51-58` +
`src/components/PageEditor.tsx:32-47` (two consumers paying the sniffing tax) →
`src/domain/blockTree.ts:32-55` (generic tree + the `sortOrder` cast at line 50) → audit tables in
`docs/reference.md`.

**Principle**: blockr shows the *cost side* of loose typing better than any sibling project: one
`Record<string, unknown>` at the center (`Block.content`) forces runtime type-sniffing at every
consumer and forecloses features (content id remapping, trace 03).

**Self-check**:
1. Design `BlockContent` as a discriminated union for five of the fifteen block types. Which
   consumers simplify, and what new compile errors appear (good ones)?
2. Why is `z.string()` + `as` *worse* than no validation at all, argumentatively?
3. Fix `buildTree`'s generic constraint so the `sortOrder` cast at `blockTree.ts:50` disappears.

## Module 3 — Business logic: the invariants of a page tree

**Read**: trace 07 (create block — Deep Dive; the unsorted-siblings finding) → trace 08 (move
page) → trace 06 (get page — Deep Dive on the permission walk) → trace 02 (archive) →
`src/domain/blockTree.ts` and `src/domain/permissions.ts` line by line.

**Principle**: the invariant table —

| Invariant | Enforced at |
|---|---|
| Page graph acyclic | `routes.ts:52-54` on move only; guard hangs on existing cycles; racy |
| Block tree renders in sortOrder | children only (`blockTree.ts:49-52`); roots never; UI never |
| Midpoint neighbors from sorted siblings | nowhere (`routes.ts:35`) |
| Block's parent on same page | nowhere |
| Reads require can_view | `routes.ts:21` ✓ |
| Writes require can_edit | nowhere (`routes.ts:33,51`) |
| Search respects permissions | nowhere (`searchIndex.ts:33-49`) |
| No live page under archived ancestor | archive ✓ / restore ✗ (`pageLifecycle.ts:9-11`) |
| Same-workspace parent on move | nowhere |

**Self-check**:
1. Three blocks created in order C(3000), A(1000), B(2000); user clicks "+" after A. Walk
   `routes.ts:35-45` and compute where the new block lands visually.
2. Two grants on one page (user can_view, workspace can_edit) — what does `resolvePermission`
   return and why is the answer "whichever comes first in the array"?
3. A page's `parentPageId` points at a deleted page. Who can read that page now, and which line
   makes it so? (`permissions.ts:31-32`.)
4. Which two flows both need "sorted siblings" and neither sorts?

## Module 4 — System design

**Read**: all of `src/server/routes.ts` in one sitting, asking of each handler: identity? authz?
tenancy? validation? invariants? audit? Then trace 05 (search-vs-ACL) and trace 04 (the second
insertion path). Then `codex.md`.

**Principle**: blockr has one well-guarded door (`getPageRoute`) in a building with no walls —
guards must be *uniform* across the boundary or they're decoration. Corollary from search: every
projection of protected data inherits its ACL.

What a senior would restructure, in order: (1) a single guarded mutation layer all writes route
through (UI included); (2) `can_edit` checks + same-workspace checks on both writes; (3) sorted
sibling reads + root sorting (or a `position` service owning ordering); (4) `BlockContent` union;
(5) permission-aware search.

**Under 10x load**: permission walk per page per check (sidebar with 200 pages = 200 walks ×
array `find`s); `buildSearchDocuments` rebuilds everything on every call; `collectDescendantIds`
is O(n·depth).

**Self-check**:
1. Sketch the sidebar's data need (200 pages, each needing an access check) and cost it under the
   current walk. What batch strategy fixes it?
2. Where would you put the single mutation layer so `page.tsx` *can't* bypass it?
3. Which of the five focus areas does trace 05 belong to, argue for two of them.

## Module 5 — Testing

**Read**: all five test files (they take ~5 minutes) → trace 07's "killer test" note → the
false-branch observation in `docs/reference.md` §12.

**Principle**: blockr's suite tests true branches of guards and happy paths of pure functions —
the *shape* of testing without its adversarial core. Every test passes; four invariants from
Module 3's table are violated in code the tests exercise.

**The 10 highest-value missing tests** (name-only):
1. Insert-after with shuffled sibling array order lands visually after the anchor (currently fails).
2. Top-level blocks render in sortOrder order (currently fails — roots unsorted).
3. `createBlockRoute` rejects a caller without can_edit (currently fails — no check).
4. `movePageRoute` rejects cross-workspace parents (currently fails).
5. `wouldCreatePageCycle` terminates on pre-cyclic data (currently hangs).
6. Search excludes pages the caller can't view (currently fails).
7. Same-page rule: block with parent on another page is rejected (currently fails).
8. Template instantiation into another workspace produces a page in the *destination* workspace (currently fails — workspaceId copied).
9. Board grouping surfaces entries with missing/unknown select values (currently fails — dropped).
10. Legal move (false branch of the cycle guard) succeeds and reparents (untested today, passes — pin it).

**Self-check**:
1. Which three of these are pure-domain tests writable in ten minutes?
2. Test 10 currently passes — why is writing it still worth it?
3. What fixture property made the seed unable to catch the unsorted-roots bug? (Seed blocks are
   inserted already-sorted — `seed.ts:11-12`.)

## Module 6 — Supporting topics

- **Auth**: the ancestor-walk ACL (trace 06 Deep Dive) vs planr/payr RBAC — resource-scoped vs
  role-scoped authorization; when a product needs both.
- **Concurrency**: the two-movers cycle race (trace 08); check-then-act again — third project,
  same shape (bookr's slot, payr's idempotency key, blockr's tree edge). State the general law.
- **Error handling**: 403-vs-404 policy fell out of an accident (trace 06); make it a decision.
- **Performance**: the three walk-heavy hot paths (permission, descendants, search) and which
  data-model change fixes each.

---

## After the syllabus

1. Triage `docs/issues/*` into `docs/issues/NNN-my-triage.md` (severity + one-sentence reasoning
   per issue). Do not open `docs/severity-list.md`.
2. Submit for grading (PROMPT 2); log misses in `docs/mistakes.md`.
