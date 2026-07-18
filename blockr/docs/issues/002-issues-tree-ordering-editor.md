# Issues — Tree, ordering, editor (`src/domain/blockTree.ts`, `src/domain/pageLifecycle.ts`, `src/components`, `src/app`)

Order is randomized. Triage each: assign a severity (blocker / major / minor / nit) and one
sentence of reasoning in your own `NNN-my-triage.md` before consulting the reviewer.

1. **Root ordering** — `src/domain/blockTree.ts:49-54` — `sortNode` sorts each node's children;
   the `roots` array itself is never sorted.
2. **Block text editing** — `src/components/PageEditor.tsx:42,46` — text inputs use
   `defaultValue` and have no change handler, so edits never reach `onUpdateBlock`.
3. **Orphaned nodes** — `src/domain/blockTree.ts:45` — items whose parent id is not in the input
   set are dropped from the tree without notice.
4. **UI insertion sort order** — `src/app/page.tsx:29` — new blocks get
   `sortOrder: current.length * 1000 + 1000`, where `current` is the global block array across
   all pages.
5. **Ignored insertion anchor** — `src/app/page.tsx:26-31` — the `afterBlockId` argument of
   `onSlashCommand` is unused and blocks are appended at the end.
6. **Repeated midpoint halving** — `src/domain/blockTree.ts:20` — insertions between the same
   neighbors halve the interval each time with no renumbering pass.
7. **Descendant collection recursion** — `src/domain/pageLifecycle.ts:13-16` — the recursion has
   no visited set and filters the full page array at each level.
8. **Restore under archived parent** — `src/domain/pageLifecycle.ts:9-11` — a page can be
   restored while its parent remains archived.
9. **Nested block rendering** — `src/app/page.tsx:16` — only blocks with `parentBlockId === null`
   are passed to the editor; child blocks are not rendered anywhere.
10. **Unsorted editor blocks** — `src/app/page.tsx:16` — the filtered block list is passed to
    `PageEditor` in array order without a `sortOrder` sort.
11. **Cycle guard termination** — `src/domain/blockTree.ts:25-28` — `wouldCreatePageCycle` loops
    on page data that already contains a cycle.
12. **sortOrder access in generic tree** — `src/domain/blockTree.ts:50` — the comparator casts
    `item` to `{ sortOrder?: number }` and defaults missing values to 0.
13. **Active page fallback** — `src/app/page.tsx:15` — when `activePageId` matches no page, the
    first page in the array is displayed.
14. **Edit metadata** — `src/app/page.tsx:24-31` — title and block edits do not update
    `lastEditedBy` or `lastEditedAt`.
15. **Client-side mutations and the server path** — `src/app/page.tsx:24-31` — title edits, block
    updates, and block inserts modify React state directly and never call the route handlers.
