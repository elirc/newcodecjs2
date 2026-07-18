# Flow: Move page

Entry point:        POST /api/pages/:id/move → `movePageRoute` (`src/server/routes.ts:51-56`)
Auth/middleware:    **None.** Moving a page needs edit rights on the page *and* on the destination parent; neither is checked. Cross-workspace moves aren't prevented either — `parentPageId` can point at a page in another workspace, splicing subtrees across tenants (and the permission walk, trace 06, would then *inherit grants across workspaces*: the move bug becomes an access bug).
Validation:         None beyond the cycle check: `pageId` unverified (moving a nonexistent page is a silent no-op via `map`), `parentPageId` unverified (dangling parent = page vanishes from every tree and — per trace 06 (B) — becomes Forbidden to everyone).
Business logic:     1. Cycle guard: walk up from the proposed parent; if we meet the page being moved, refuse (`routes.ts:52-54`, `blockTree.ts:23-30`).
                    2. Reparent via map-copy (`routes.ts:55`).
                    Invariants: the page graph stays acyclic — enforced (with a hole, below); every `parentPageId` references an existing page in the same workspace — not enforced; `sortOrder` among new siblings — not addressed at all (the moved page keeps its old `sortOrder`, landing at an arbitrary position among new siblings).
DB queries:         `UPDATE pages SET parent_page_id = $1 WHERE id = $2;`
                    The cycle check in SQL is a recursive CTE up the ancestor chain — and worth noting: under concurrency the check-then-update needs a serializable transaction or a closure-table design; two simultaneous moves (A under B, B under A) can each pass the check against the old state and then both commit — the cycle guard is TOCTOU-racy in any real deployment.
Side effects:       None (no history, no `lastEditedAt`, no event — a structural change with zero audit trail; planr journals every field change, blockr journals nothing).
Response:           `void`. Error: bare `"Cannot move a page under its own descendant"`.
Failure modes:      - **Pre-existing cycle in data** → `wouldCreatePageCycle`'s `while (cursor)` (`blockTree.ts:25-28`) never terminates: the guard against creating cycles hangs on existing ones. A visited-set makes it total.
                    - Self-move (`parentPageId === pageId`): caught — first loop iteration matches. Good.
                    - The concurrent-moves race above: unobservable in-memory (synchronous), live in any DB translation.
                    - Archived pages: moving an archived page, or moving a live page *under* an archived parent, both silently allowed — the soft-delete predicate forgotten again (third sighting; see traces 02, 06).
Why it's built this way: Cycle detection by ancestor walk is the minimal correct guard for a parent-pointer tree, and refusing the move (rather than "fixing" it) is right. The absent pieces — auth, tenancy, sibling ordering, audit — are each one-line calls into modules this repo already has (`canAccessPage`, workspace compare, `midpoint`), which makes this flow the best "finish the feature" exercise in blockr.
Focus-area notes:   - **Business logic**: enumerate the *four* invariants a page move must preserve (acyclic, same-workspace, valid parent, sane sibling order) and score the code 1-for-4.
    - **System design**: parent-pointer trees make cycle checks O(depth) walks and subtree queries recursive; closure tables / materialized paths make both cheap and can make cycles unrepresentable. When does the rewrite pay for itself?
    - **Concurrency**: explain the two-movers race in your own words, then say where the fix lives (storage layer, not code layer — same conclusion as bookr's booking race and payr's idempotency race; the third repetition of this workspace's central lesson).
    - **Testing**: `blockTree.test.ts:12-14` tests the guard's true branch. Missing: false branch (legal move), self-move, dangling parent, and the hang (a test with a timeout would document the non-termination).
