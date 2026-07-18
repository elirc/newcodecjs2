# Issues — Analytics and pagination (`src/domain/analytics.ts`, `src/domain/cursorPagination.ts`, `src/server/routes.ts:65-80`)

Order is randomized. Triage each: assign a severity (blocker / major / minor / nit) and one
sentence of reasoning in your own `NNN-my-triage.md` before consulting the reviewer.

1. **newCustomers definition** — `src/domain/analytics.ts:19` — the metric counts distinct
   customer ids seen in the window, computed from `scoped` (all statuses) rather than any notion
   of first-ever activity.
2. **Cursor decoding of malformed input** — `src/domain/cursorPagination.ts:10-13` — undecodable
   cursors produce `undefined` fields and the declared return type remains
   `{ createdAt: string; id: string }`.
3. **Refund amounts in volume** — `src/domain/analytics.ts:16` — `grossVolume` sums the full
   `amount` of `refunded` and `partially_refunded` payments; the `Refund` type
   (`src/domain/types.ts:63-69`) is not referenced by any code.
4. **Missing anchor behavior** — `src/domain/cursorPagination.ts:18-20` — when the cursor row is
   not found, `findIndex` returns −1 and pagination restarts at index 0.
5. **Currency grouping** — `src/domain/analytics.ts:16-17` — amounts are summed across all
   payments without grouping by `currency`.
6. **Inclusive window bounds** — `src/domain/analytics.ts:12` — the date filter uses `>= from`
   and `<= to`.
7. **Sort per request** — `src/domain/cursorPagination.ts:16` — every page copies and re-sorts
   the full record array, and the anchor search at line 19 scans linearly.
8. **partially_refunded in netVolume** — `src/domain/analytics.ts:17` — `netVolume` includes only
   `succeeded` payments, giving partially refunded payments a contribution of zero.
9. **Status filter values** — `src/server/routes.ts:77` — `query.status` is compared as a free
   string; unrecognized values yield an empty result set.
10. **successfulPayments population** — `src/domain/analytics.ts:18` — the count includes
    `refunded` and `partially_refunded` payments.
11. **localeCompare in sort** — `src/domain/cursorPagination.ts:16` — ordering depends on
    `localeCompare` of concatenated `createdAt:id` strings.
12. **Cursor separator** — `src/domain/cursorPagination.ts:7,11` — cursors join and split on `|`
    with no handling for ids containing that character.
13. **String date comparison** — `src/domain/analytics.ts:12` — `from`/`to` are compared to
    `createdAt` lexicographically without parsing or format validation.
14. **Final page cursor** — `src/domain/cursorPagination.ts:25` — a last page whose size equals
    the limit returns a `nextCursor` that leads to an empty page.
15. **Analytics test coverage** — `src/domain/analytics.ts` — the module has no test file.
