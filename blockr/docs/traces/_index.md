# Blockr — Flow Index

Every meaningful request/event path. Blockr has no HTTP wiring or DB: `src/server/routes.ts`
exports three handlers over a `BlockrStore` of in-memory arrays; page lifecycle, search, database
views, and templates are domain modules without routes. Trace "DB queries" sections show the SQL
the array operations stand in for.

## All flows

| NN | Flow | Kind | Tier | One-liner |
|----|------|------|------|-----------|
| 01 | [Database views](01-database-views.md) | Domain (no route) | 1 | Filter entries by property values; group by select property for boards |
| 02 | [Archive / restore](02-archive-restore.md) | Domain (no route) | 1 | Archive a page with all descendants; restore one page only |
| 03 | [Template instantiation](03-template-instantiation.md) | Domain (no route) | 1 | Deep-copy a template page + blocks with id remapping |
| 04 | [UI editor flow](04-ui-editor.md) | UI page | 1 | Sidebar tree + block editor over local state; most edits don't persist |
| 05 | [Search](05-search.md) | Domain (no route) | 2 | Term-frequency scoring over page docs — with no permission filtering |
| 06 | [Get page](06-get-page.md) | GET handler | 2 | Permission walk up the page tree, then build the block tree |
| 07 | [Create block](07-create-block.md) | POST handler | 2 | Validate → find sibling neighbors → midpoint sortOrder → append |
| 08 | [Move page](08-move-page.md) | POST handler | 2 | Cycle detection walk, then reparent |

## Suggested reading order (simplest → hardest)

1. **01 database views** — small pure functions; two sharp edges.
2. **02 archive/restore** — recursion over a tree stored as a flat list.
3. **03 template instantiation** — id remapping; the map-then-copy idiom.
4. **04 UI editor** — see what the client actually does before auditing the server.
5. **05 search** — scoring is simple; what's *missing* (permissions) is the lesson.
6. **06 get page** — the only properly guarded read in all five projects; study the walk.
7. **07 create block** — fractional ordering meets an unsorted array.
8. **08 move page** — cycle invariants and the guard that loops forever on bad data.

## Tier rationale

- **06 (Tier 2)**: auth boundary done mostly right — the inheritance walk in
  `resolvePermission` is the best permission code in the workspace and still has a
  first-match-wins subtlety worth a deep dive.
- **07 (Tier 2)**: multi-step logic with an ordering invariant that quietly doesn't hold
  (unsorted siblings + unsorted roots) — a particularly *bad* example of business-logic
  correctness hiding under a good algorithm (midpoint).
- **08 (Tier 2)**: invariant enforcement (acyclicity) plus two missing boundaries (auth, tenancy).
- **05 (Tier 2)**: flagged as a particularly instructive *system design* case: a search feature
  whose data path bypasses the authorization model entirely.
- **01–04 (Tier 1)**: narrative; each carries one focused lesson.
