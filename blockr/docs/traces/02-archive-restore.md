# Flow: Archive / restore page tree

Entry point:        None — `archivePageTree` / `restorePageOnly` (`src/domain/pageLifecycle.ts:3-11`) have no routes.
Auth/middleware:    None (would require `can_edit` or better on the root of the subtree).
Validation:         None. Archiving a nonexistent `pageId` maps over everything and changes nothing — silent no-op.
Business logic:     1. Archive: collect all descendant ids recursively (`pageLifecycle.ts:13-16`), stamp `archivedAt` on the set (`pageLifecycle.ts:4-6`). Cascade down — matches Notion ("delete" a page, its subtree goes too).
                    2. Restore: **one page only** (`pageLifecycle.ts:9-11`) — children stay archived, and nothing checks whether the restored page's *parent* is still archived.
                    Invariant intended: no visible page has an archived ancestor. Archive preserves it; restore can violate it (restored child under archived parent = a page reachable by id but invisible in every tree UI).
DB queries:         Archive would be a recursive CTE:
                    `WITH RECURSIVE sub AS (SELECT id FROM pages WHERE id = $1 UNION ALL SELECT p.id FROM pages p JOIN sub ON p.parent_page_id = sub.id) UPDATE pages SET archived_at = $2 WHERE id IN (SELECT id FROM sub);`
                    The in-memory version does the same walk in O(n · depth) — `collectDescendantIds` re-filters the whole array at every level (`pageLifecycle.ts:14`).
Side effects:       None modeled. Real ones missing: search re-indexing happens implicitly (search filters `archivedAt`, `searchIndex.ts:20`) — good; permission grants on archived pages are *not* cleaned or suspended; blocks under archived pages remain fully readable via `getPageRoute` (`routes.ts:20-31` never checks `archivedAt`!).
Response:           New `Page[]`.
Failure modes:      - **Cyclic page data** (which `movePageRoute` tries to prevent but pre-existing bad data could contain): `collectDescendantIds` recurses infinitely → stack overflow. No visited-set.
                    - Restore-under-archived-parent (above) — an orphaned live page.
                    - Concurrent archive + move: archive computes the descendant set, a move reparents a page into the subtree after collection — new child escapes archiving. In-memory it's atomic; the SQL version needs the CTE and UPDATE in one statement (it is) — a nice case where the DB idiom is *safer* than the code idiom.
Why it's built this way: Cascade-down archive + single restore is actually Notion's semantic (restoring a page from trash asks about the subtree separately). The missing parent-check on restore is the gap, not the asymmetry itself.
Focus-area notes:   - **Business logic**: state the invariant ("no live page under an archived ancestor") and check each function against it. One preserves it, one can break it, and one *reader* (`getPageRoute`) doesn't care at all — three different relationships to the same rule.
    - **System design**: soft-delete via timestamp (`archivedAt: string | null`, `types.ts:21`) — enumerate every query in the repo that must remember to filter it. (`searchIndex.ts:20` remembers; `routes.ts:25`, `page.tsx:15-16`, `permissions.ts:31` forget.) Soft-delete's hidden cost is that *every* read path inherits a predicate.
    - **Testing**: `pageLifecycle.test.ts` covers the cascade. Missing: restore-under-archived-parent, unknown id, cycle safety.
