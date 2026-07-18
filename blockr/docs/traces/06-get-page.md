# Flow: Get page

Entry point:        GET /api/pages/:id → `getPageRoute` (`src/server/routes.ts:20-31`)
Auth/middleware:    `canAccessPage(..., required: "can_view")` (`routes.ts:21-23`) — the only read-path permission check in all five projects. `userId`/`workspaceId` still arrive client-asserted in `input`; the check is real, the identity isn't.
Validation:         None on the input object (ids are trusted strings). Notably absent: no `archivedAt` check — archived pages remain fully readable if a grant exists.
Business logic:     1. Permission walk (see Deep Dive): nearest ancestor with a matching grant decides; rank compare against `required` (`permissions.ts:10-20`).
                    2. Page lookup (`routes.ts:25-26`) — *after* the permission check.
                    3. Build the nested block tree from the page's flat blocks (`routes.ts:29`, `blockTree.ts:32-55`).
DB queries:         Permission walk would be a recursive CTE up the ancestor chain joined to `permissions`; blocks:
                    `SELECT * FROM blocks WHERE page_id = $1 ORDER BY parent_block_id, sort_order;` — note the ORDER BY: SQL forces you to say the ordering, and this code forgets half of it (roots — see trace 07).
Side effects:       None.
Response:           `{ page, blocks: TreeNode<Block>[] }`. Errors: `"Forbidden"` and `"Page not found"` bare throws — but see failure modes for which one you actually get.
Failure modes:      - Nonexistent page: `resolvePermission` walks, finds no page, returns null (`permissions.ts:31-32`) → **"Forbidden"**, not "Page not found" — the `routes.ts:26` branch is unreachable for missing pages. Accidentally good security (no existence oracle), confusing API contract; either way it should be a *decision*, and it's an accident.
                    - Malformed page graph with a cycle → the walk at `permissions.ts:30-44` never terminates (no visited set, same hole as `wouldCreatePageCycle` — trace 08).
                    - Blocks whose `parentBlockId` points to a block on another page (nothing prevents creating one — trace 07): dropped silently by `buildTree` (`blockTree.ts:45` `?.`) — content exists and never renders.
Why it's built this way: Permission-inheritance-by-ancestor-walk is the Notion model and the natural fit for a page tree: grants are sparse, most pages inherit. Checking permission *before* existence gives the no-oracle property. Both good calls (one deliberate, one probably not).
Focus-area notes:   - **Business logic**: the "nearest grant wins" rule means a *lower* grant on a child overrides a higher grant on a parent (restriction), and also that multiple grants on the same page tie-break by array order — see Deep Dive (C).
    - **System design**: compare the three sibling permission systems: planr (RBAC table, never called), payr (RBAC, called first-line), blockr (resource-ACL walk, called on read only — `createBlockRoute` and `movePageRoute` skip it, traces 07/08). One repo, three auth postures.
    - **Testing**: `permissions.test.ts` covers workspace-grant inheritance — decent. Missing: rank comparison (`can_view` grant vs `can_edit` required), public grants, same-page multiple grants, missing page → Forbidden.

## Deep Dive

```ts
// src/domain/permissions.ts:22-47
export function resolvePermission(input: {...}): Permission | null {
  let cursor: string | null = input.pageId;
  while (cursor) {                                        // (A)
    const page = input.pages.find((candidate) => candidate.id === cursor);
    if (!page) return null;                               // (B)

    const direct = input.permissions.find(                // (C)
      (permission) =>
        permission.pageId === cursor &&
        ((permission.granteeType === "user" && permission.granteeId === input.userId) ||
          (permission.granteeType === "workspace" && permission.granteeId === input.workspaceId) ||
          permission.granteeType === "public")            // (D)
    );

    if (direct) return direct;                            // (E)
    cursor = page.parentPageId;                           // (F)
  }
  return null;
}
```

- **(A)/(F)** The ancestor walk. Termination depends on the page graph being acyclic — an invariant
  `movePageRoute` tries to maintain (`routes.ts:52-54`) but nothing *verifies* on read. Defensive
  fix is a `visited` set; architectural fix is making cycles unrepresentable (closure table / path
  column). Depth is unbounded: a 1,000-deep chain does 1,000 × `Array.find` over all pages — O(depth · n).
- **(B)** Missing page anywhere in the chain → null → caller says "Forbidden". Note this triggers
  for a *broken parent link* too: a dangling `parentPageId` makes every descendant silently
  inaccessible — a data-integrity failure surfacing as a permissions failure, which is exactly the
  kind of miscategorized bug that eats an on-call afternoon.
- **(C)** `Array.find` = **first match in array order**, not best match. A page with
  `[{user: can_view}, {workspace: can_edit}]` resolves `can_view` for that user — the user's
  *personal* grant downgrades them below their own workspace grant. Is that restriction semantics
  (deliberate) or accident? Nothing in code or tests says. The alternative — collect all matches,
  take max rank — is 3 lines. The lesson: when multiple grants can match, "which wins" is a
  business rule, and `find` silently encodes "whichever was inserted first".
- **(D)** `public` matches any caller — including one with a garbage `userId`. Fine for view-links;
  note rank still applies, so a public `can_view` grant doesn't let strangers edit… unless someone
  creates a public `can_edit` grant, which the type happily allows (`types.ts:85`).
- **(E)** Early return = nearest-ancestor-wins. Combined with (C): nearest wins, then first wins.
  Two tie-break rules deep, zero documented.

```ts
// src/domain/permissions.ts:10-20 — the rank compare
const rank = { can_view: 1, can_comment: 2, can_edit: 3, full_access: 4 };
return effective ? rank[effective.level] >= rank[input.required] : false;
```

Ordered permission levels as a rank map — simple and correct; adding a level forces editing one
object. Compare with planr's *set*-based permissions (`permissionsByRole`): ranks model "levels
subsume", sets model "capabilities compose". Know which shape your domain needs before copying either.
