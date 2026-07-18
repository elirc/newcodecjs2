# Flow: Board card move

Entry point:        UI event — clicking a card on the board → `src/components/IssueBoard.tsx:28-35` → `onMoveIssue` → `page.tsx:32` → local `patchIssue` (`src/app/page.tsx:18-20`)
Auth/middleware:    None. This never reaches `src/server/routes.ts` — the mutation is applied directly to React state.
Validation:         None. The patch is constructed by the component itself (`status` + `sortOrder`), so it is well-formed by construction — but nothing checks that `status` is in the team's `workflowStatuses` (`src/domain/types.ts:21`).
Business logic:     1. `IssueBoard` computes `visible` = filter + sort by `sortOrder` asc (`IssueBoard.tsx:14`).
                    2. Per column, `columnIssues` = visible issues with that status (`IssueBoard.tsx:19`).
                    3. On click, take the clicked card's own neighbors: `before = columnIssues[index-1]?.sortOrder ?? null`, `after = columnIssues[index+1]?.sortOrder ?? null` (`IssueBoard.tsx:32-33`).
                    4. New `sortOrder` = `midpoint(before, after)` (`src/domain/syncEngine.ts:67-72`).
                    5. `page.tsx:18-20` maps the patch into local state.
                    Invariant that should hold: `sortOrder` values within a column stay unique and finite. Nothing enforces either.
DB queries:         None. The real system would run:
                    `UPDATE issues SET status = $1, sort_order = $2, updated_at = now() WHERE id = $3 AND workspace_id = $4;`
Side effects:       None. No history record, no workflow rule evaluation, no server call — contrast with flow 05 where all three exist.
Response:           n/a. React re-renders with the new order.
Failure modes:      - The click handler uses the card's *own* neighbors, so the card "moves" between the two cards it is already between: the position is unchanged but `sortOrder` mutates anyway — a no-op that still dirties state.
                    - `midpoint(before, after)` with repeated inserts between the same neighbors halves the gap each time; after ~50 operations two floats become equal and ordering between them is undefined. There is no rebalancing pass anywhere in the repo.
                    - `midpoint(null, after)` returns `after - 1000` (`syncEngine.ts:69`) which can collide with an existing card's `sortOrder` or go negative — no uniqueness check.
                    - Seed data uses `sortOrder` 1000 and 2000 (`src/data/seed.ts:48,66`); `midpoint(null, null)` returns exactly 1000 (`syncEngine.ts:68`), so the first card added to an empty column collides with `iss_1`.
Why it's built this way: Fractional indexing (midpoint) is the standard trick for reorderable lists — one row updated per move instead of renumbering the column (`O(1)` write vs `O(n)`). That part is genuinely good design. Wiring it to a plain click instead of drag-and-drop (despite `@dnd-kit/core` in `package.json`) and skipping the server round-trip entirely are the shortcuts. A senior would route this through the same patch pipeline as flow 05 and add a rebalance job for when gaps get small.
Focus-area notes:   - **Business logic**: this is the cleanest place in the repo to study *invariant erosion* — a correct algorithm (midpoint) with none of its preconditions enforced.
                    - **Data modeling**: `sortOrder: number` (`types.ts:52`) vs the alternative of a lexicographic string key (what Figma/Linear actually use) — study why floats run out of precision and strings don't.
                    - **Testing**: `syncEngine.test.ts:21-23` tests only the happy midpoint. The exhaustion case and both `null` branches are untested.
