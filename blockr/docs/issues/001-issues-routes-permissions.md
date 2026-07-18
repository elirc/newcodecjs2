# Issues — Routes and permissions (`src/server/routes.ts`, `src/domain/permissions.ts`)

Order is randomized. Triage each: assign a severity (blocker / major / minor / nit) and one
sentence of reasoning in your own `NNN-my-triage.md` before consulting the reviewer.

1. **Multiple grants on one page** — `src/domain/permissions.ts:34-40` — when several permissions
   match the same page, `Array.find` returns the first in array order rather than the highest
   level.
2. **Block type cast** — `src/server/routes.ts:9,43` — `type` is validated as `z.string()` and
   then cast to `Block["type"]`.
3. **Permission check on block creation** — `src/server/routes.ts:33-49` — `createBlockRoute`
   performs no call to `canAccessPage`.
4. **Missing page response** — `src/server/routes.ts:21-26` with `src/domain/permissions.ts:31-32` —
   a nonexistent page returns `"Forbidden"`; the `"Page not found"` branch is unreachable.
5. **Cross-workspace page moves** — `src/server/routes.ts:51-56` — the new `parentPageId` is not
   checked against the moved page's workspace.
6. **Parent block page membership** — `src/server/routes.ts:35-46` — a `parentBlockId` referring
   to a block on a different page is accepted.
7. **Sibling ordering before neighbor selection** — `src/server/routes.ts:35-38` — the sibling
   array is used in insertion order and neighbors for the midpoint are indexed from it directly.
8. **Permission check on page moves** — `src/server/routes.ts:51-56` — `movePageRoute` performs
   no permission or identity check.
9. **Walk termination** — `src/domain/permissions.ts:30-44` — the ancestor loop has no visited
   set or depth bound.
10. **Anchor not found** — `src/server/routes.ts:36-38` — an `afterBlockId` absent from the
    sibling list yields index −1 and the new block is placed before the first sibling.
11. **Archived pages in reads** — `src/server/routes.ts:20-31` — `getPageRoute` does not consult
    `archivedAt`.
12. **Move of nonexistent page** — `src/server/routes.ts:55` — moving an unknown `pageId` maps
    over the array and returns without error.
13. **Page metadata on edits** — `src/server/routes.ts:33-49` — block creation does not update the
    page's `lastEditedBy` or `lastEditedAt`.
14. **Concurrent moves and the cycle guard** — `src/server/routes.ts:52-55` — the cycle check and
    the reparent write are separate steps over shared state.
15. **Public grant levels** — `src/domain/types.ts:83-85` — the type permits a
    `granteeType: "public"` permission with level `can_edit` or `full_access`.
