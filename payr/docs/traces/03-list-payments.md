# Flow: List payments

Entry point:        GET /api/payments?cursor=…&status=…&mode=… → `listPaymentsRoute` (`src/server/routes.ts:73-80`)
Auth/middleware:    `requirePermission(member, "payments.read")` (`routes.ts:74`) — present and correct.
Validation:         None on the query object. `status` is a raw string compared against payment status (`routes.ts:77`) — a typo like `succeded` silently returns an empty page instead of a 400. `cursor` is decoded without any integrity check (see Deep Dive). `mode` is typed `"live" | "test"` but nothing at runtime rejects other strings.
Business logic:     1. Scope: `orgId === member.orgId && mode === query.mode` (`routes.ts:76`) — tenancy from the authenticated member, not the query. Right.
                    2. Optional status filter (`routes.ts:77`).
                    3. `pageByCreatedAt(rows, { cursor, limit: 25 })` (`routes.ts:79`) — limit is fixed; clients can't request page size (defensible).
DB queries:         In-memory. The real query this pagination style implies:
                    `SELECT * FROM payments WHERE org_id = $1 AND mode = $2 [AND status = $3] AND (created_at, id) < ($cursor_created_at, $cursor_id) ORDER BY created_at DESC, id DESC LIMIT 25;`
                    Note the in-memory version does something importantly different — it *finds the cursor row by equality and slices after it* rather than filtering by inequality. See Deep Dive for why that matters.
Side effects:       None.
Response:           `CursorPage<Payment>` — `{ data, nextCursor }` (`cursorPagination.ts:1-4`). Clean envelope; no total count (correct for cursor pagination — counting defeats the purpose).
Failure modes:      - Malformed cursor: `decodeCursor` on garbage base64 yields `undefined` fields → `findIndex` returns −1 → `+1` → `0` → **silently restarts from page one** (`cursorPagination.ts:17-20`). A paginating client with a corrupted cursor loops forever re-reading the head.
                    - Deleted anchor row: same path — the cursor row no longer exists, `findIndex` −1, silent restart with duplicate results. Equality-anchored cursors break when the anchor disappears; inequality cursors (the SQL above) don't.
                    - Exact-multiple-of-limit totals: last full page returns a `nextCursor` to an empty page (`cursorPagination.ts:25`) — one wasted round trip, standard tradeoff, fine.
Why it's built this way: Opaque compound cursor `(createdAt, id)` with a deterministic tiebreak is the *right* pagination design — it's what offset pagination should always be upgraded to. The implementation choice (find-anchor-then-slice) is the in-memory shortcut that must not survive translation to SQL.
Focus-area notes:   - **Data modeling**: the tiebreak id exists because `createdAt` ties are real (`cursorPagination.test.ts:8-9` has two rows with identical timestamps). Without it, rows at a page boundary with equal timestamps get skipped or duplicated. This is the #1 pagination bug in production systems.
    - **Testing**: the existing test covers the tie at the boundary — genuinely good. Missing: malformed cursor, deleted anchor, empty set.
    - **TypeScript**: `pageByCreatedAt<T extends { createdAt: string; id: string }>` (`cursorPagination.ts:15`) — a structural constraint generic; any row shape with those two fields paginates. Compare with bookr's `mustFind<T extends { id: string }>`.

## Deep Dive

```ts
// src/domain/cursorPagination.ts:6-27
export function encodeCursor(record: { createdAt: string; id: string }): string {
  return Buffer.from(`${record.createdAt}|${record.id}`).toString("base64url");   // (A)
}

export function decodeCursor(cursor: string): { createdAt: string; id: string } {
  const [createdAt, id] = Buffer.from(cursor, "base64url").toString("utf8").split("|");  // (B)
  return { createdAt, id };
}

export function pageByCreatedAt<T extends { createdAt: string; id: string }>(records: T[], input: { cursor?: string; limit: number }): CursorPage<T> {
  const sorted = [...records].sort((a, b) => `${b.createdAt}:${b.id}`.localeCompare(`${a.createdAt}:${a.id}`));  // (C)
  const decoded = input.cursor ? decodeCursor(input.cursor) : null;
  const startIndex = decoded
    ? sorted.findIndex((record) => record.createdAt === decoded.createdAt && record.id === decoded.id) + 1        // (D)
    : 0;
  const data = sorted.slice(Math.max(0, startIndex), Math.max(0, startIndex) + input.limit);                       // (E)

  return {
    data,
    nextCursor: data.length === input.limit && data.at(-1) ? encodeCursor(data.at(-1)!) : null                     // (F)
  };
}
```

- **(A)** Opaque cursor: base64url so clients can't (easily) construct or reason about it — good
  hygiene; the composite `createdAt|id` is the *position*, not an offset, so inserts above the
  cursor don't shift the page. That's the entire point of cursor pagination — say it in one
  sentence in your own words before moving on.
- **(B)** No validation: garbage in → `split("|")` yields one element → `id` is `undefined`, and
  the return type *lies* (`id: string`). Also an id containing `|` would break round-tripping —
  impossible for seeded `pay_…` ids, unenforced in general. A zod check or a `if (!createdAt || !id) throw` turns silent restart into a 400.
- **(C)** Sort descending by string concatenation compare. Two subtleties: (1) `localeCompare` is
  locale-sensitive collation — for ASCII ISO strings and ids it's effectively codepoint order, but
  plain `<`/`>` comparison would be the more predictable tool; (2) the concatenation uses `:` as
  separator here but `|` in the cursor — harmless, and a nice example of duplicated micro-decisions
  drifting.
- **(D)** The anchor search: **equality**, not inequality. Consequences: O(n) scan per page (the
  whole array is also re-sorted per page — O(n log n) per request); and if the anchor is gone
  (deleted, or filtered out because the caller changed `status` between pages!) the result is
  `-1 + 1 = 0` — a silent restart. Changing filters mid-pagination invalidates the cursor and this
  code can't tell. The SQL translation `WHERE (created_at, id) < (…)` is immune to all of this.
- **(E)** `Math.max(0, startIndex)` — dead guard: `findIndex + 1` is ≥ 0 always. Guards that can't
  fire are worth noticing; they usually mean the author wasn't sure of the invariant.
- **(F)** `nextCursor` from the last row of a *full* page. Correct, with the empty-final-page
  tradeoff noted above. `data.at(-1)` checked truthy then `!`-asserted — belt and suspenders in the
  same expression.
