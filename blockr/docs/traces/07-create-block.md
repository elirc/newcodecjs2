# Flow: Create block

Entry point:        POST /api/blocks → `createBlockRoute` (`src/server/routes.ts:33-49`)
Auth/middleware:    **None** — twelve lines below `getPageRoute`'s careful `can_view` check, the write path requires nothing. Any caller can append blocks to any page in any workspace. `canAccessPage(..., "can_edit")` is one import away and absent.
Validation:         `createBlockSchema` (`routes.ts:6-12`): all fields present-and-shaped, nothing more. What SHOULD be rejected but isn't: unknown `pageId` (block lands on a nonexistent page), `parentBlockId` on a *different page* (creates a cross-page parent link that `buildBlockTree` silently drops — content black hole, see trace 06), `type` outside `BlockType` (see Deep Dive (B)), `content` of any shape for any type (a `todo` with no `checked`, an `image` with no url — all fine per schema).
Business logic:     1. Collect siblings: same page + same parent (`routes.ts:35`).
                    2. Find the anchor (`afterBlockId`) position (`routes.ts:36`).
                    3. Take neighbors' sortOrders, midpoint between them (`routes.ts:37-45`, `blockTree.ts:16-21`).
                    4. Append (`routes.ts:47`).
                    Invariant: sortOrder places the new block immediately after the anchor in *visual* order. **Violated** — see Deep Dive (A).
DB queries:         `INSERT INTO blocks (id, page_id, parent_block_id, type, content, sort_order) VALUES (...);`
                    plus the sibling read: `SELECT sort_order FROM blocks WHERE page_id = $1 AND parent_block_id IS NOT DISTINCT FROM $2 ORDER BY sort_order;` — again, SQL's mandatory ORDER BY is exactly what the code forgot.
Side effects:       None. Missing: `lastEditedAt/By` on the page never touched (`types.ts:18-19`), no history/undo model exists at all (contrast planr's `IssueHistory`).
Response:           The created `Block`. Errors: `ZodError` only.
Failure modes:      - Stale/foreign `afterBlockId` (not among siblings): `findIndex` → −1 → `before = siblings[-1] ?? null` → `null`, `after = siblings[0]` → block inserted at the *front* — a lost-anchor silently becomes "prepend", the least likely user intent. Compare payr's cursor restart: same silent-fallback-to-wrong-place pattern.
                    - Concurrent inserts after the same anchor: both compute the same midpoint → equal sortOrders → tie rendered in array order (untested, undefined).
                    - Midpoint float exhaustion after ~50 inserts at the same gap (`blockTree.ts:20`), no rebalancer — same as planr; here it's the *primary* editor operation, so it's reachable by one enthusiastic user in one afternoon.
Why it's built this way: Fractional indexing is the right family of solution (one write per insert). Everything wrong is in the preconditions: neighbors must come from a *sorted* sibling list, anchors must be validated, ties must be impossible or tie-broken. An algorithm's correctness proof always has premises; this route imports the algorithm and leaves the premises at the door.
Focus-area notes:   - **Business logic**: the unsorted-siblings bug below is the repo's cleanest example of "correct function, false premise".
    - **TypeScript**: Deep Dive (B) — `as Block["type"]` vs `z.enum`. One line of schema deletes a lie.
    - **Testing**: no route tests. The killer test is 4 lines: insert three blocks with shuffled array order, insert after the middle one, assert visual position.
    - **System design**: this is the second of two insertion paths (trace 04's UI appends locally with `length*1000`); they disagree on strategy and neither updates page metadata.

## Deep Dive

```ts
// src/server/routes.ts:34-48
const input = createBlockSchema.parse(body);
const siblings = store.blocks.filter((block) =>
  block.pageId === input.pageId && block.parentBlockId === input.parentBlockId);   // (A)
const afterIndex = input.afterBlockId ? siblings.findIndex((block) => block.id === input.afterBlockId) : -1;
const before = siblings[afterIndex]?.sortOrder ?? null;
const after = siblings[afterIndex + 1]?.sortOrder ?? null;
const block: Block = {
  id: crypto.randomUUID(),
  pageId: input.pageId,
  parentBlockId: input.parentBlockId,
  type: input.type as Block["type"],                                               // (B)
  content: input.content,
  sortOrder: midpoint(before, after)
};
store.blocks.push(block);
```

- **(A) The premise violation.** `filter` preserves *insertion* order, but the neighbor math three
  lines later assumes *sortOrder* order. The moment any block is inserted out of visual sequence
  (which is the entire point of midpoint ordering), array order and visual order diverge — then
  "the block after the anchor" per the array is not the block after the anchor on screen, and the
  midpoint lands the new block somewhere visually arbitrary. One `.sort((a, b) => a.sortOrder - b.sortOrder)`
  on this line restores the premise. Now cross-check the *reader*: `buildTree` sorts children
  (`blockTree.ts:49-52`) but never sorts `roots` (`blockTree.ts:53-54` — `roots.forEach(sortNode)`
  sorts each root's *children*, not the roots array) — so top-level blocks render in insertion
  order no matter what sortOrder says. Two halves of one feature, each assuming the other does the
  sorting; nobody does. (And the UI, trace 04, ignores sortOrder too — three consumers, three
  behaviors.)
- **(B) The cast.** Schema says `type: z.string()` (`routes.ts:9`); the domain type is a 15-literal
  union (`types.ts:25-40`). `as Block["type"]` bridges them by fiat: `type: "banana"` parses,
  casts, persists. Every downstream `if (block.type === "todo")` now has an unreachable-in-types,
  reachable-in-data else-world. `z.enum([...])` with the actual list — or better,
  `z.enum` derived from a single source-of-truth array — deletes the cast *and* the lie. This is
  the exact planr `JSON.parse`-`as` pattern wearing different clothes: parse gives you `unknown`ish
  data, a cast launders it, the type system reports clean.
- **Anchor null semantics**: `afterBlockId: null` → `afterIndex = -1` → `before = null`,
  `after = siblings[0]?.sortOrder` → **prepend**. If callers mean "append at end" (the common
  default — see the UI's `+` behavior), they must pass the last sibling's id, which requires them
  to know the sorted order… which the server also doesn't know. The API contract for "insert at
  end" simply doesn't exist.
