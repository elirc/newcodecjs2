# Payr Engineering Conventions

These are the rules Payr code is supposed to follow. Each one is checked against the code below. Paths are relative to `payr/`.

- Never store full secret API keys.
- Enforce RBAC in server handlers before UI decisions.
- Use cursor pagination for payment and event lists.
- Store audit events as immutable append-only records.
- Treat live and test mode as isolated data planes.
- Make idempotency explicit on every write that can duplicate money movement.

## Where each convention stands in the code

| Convention | Status | Evidence |
| --- | --- | --- |
| No full secret keys stored | Followed | `createApiKey` returns the plaintext key once. The record keeps only `keyPrefix` and a SHA-256 `keyHash` (`src/domain/apiKeys.ts:9-37`). `verifyApiKey` compares hashes with `===` (`apiKeys.ts:39-41`) rather than `timingSafeEqual`. |
| RBAC in handlers | Followed in the routes that exist | Each handler calls `requirePermission` first (`src/server/routes.ts:23, 66, 74`). The role matrix is in `src/domain/rbac.ts:16-21`. There are no routes yet for API keys, webhooks, or members. |
| Cursor pagination | Payments only | `listPaymentsRoute` pages through `pageByCreatedAt` with a fixed `limit: 25` (`routes.ts:73-80`). There is no event-list route. If the cursor's row no longer exists, `findIndex` returns `-1`, and `+ 1` silently restarts at page one (`src/domain/cursorPagination.ts:18-20`). When the last page is exactly full, the code still issues a `nextCursor` that leads to an empty page (`cursorPagination.ts:25`). |
| Append-only audit events | Partly | `createPaymentRoute` only ever pushes to `store.events` (`routes.ts:50-59`). `Event` has no actor field (`src/domain/types.ts:71-80`), so the log can't say which member acted. Event types `api_key.created` and `api_key.revoked` are declared, but nothing emits them. |
| Live/test isolation | **Leaks through idempotency** | The reads filter on `payment.mode` (`routes.ts:68, 76`). The idempotency cache key, however, is only `orgId:key` (`src/domain/idempotency.ts:34-36`). A key used for a test payment will replay that test payment for a live request. |
| Explicit idempotency on money writes | Followed, with a gap | `createPaymentRoute` requires an `Idempotency-Key` header and replays the stored response (`routes.ts:24-28`). The replay happens before the body is parsed and is not compared with it, so reusing a key with a different `amount` silently returns the original payment. No refund route exists yet. |

## Exercises

No install is needed. The domain modules have only `import type` and `node:crypto` imports, so they load in Node 22.6+ with `--experimental-strip-types`. `routes.ts` imports `zod` and needs a full install. Run the commands from `payr/`.

1. **Scope idempotency by mode.**
   Goal: include `mode` in the idempotency cache key, or keep separate stores per mode, so test and live requests can never replay each other.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {InMemoryIdempotencyStore}=await import('./src/domain/idempotency.ts');const s=new InMemoryIdempotencyStore();s.set('org_1','k1',{id:'pay_test',mode:'test'});console.log(s.get('org_1','k1'))"` prints the stored record today, with `response: { id: 'pay_test', mode: 'test' }`, even though the lookup never names a mode. After your change, `get` requires the mode, and a lookup for `live` returns `null`.

2. **Reject key reuse with a different body.**
   Goal: store a hash of the request body next to the response. On replay, return a conflict error when the hash differs.
   **Check:** `grep -n "fingerprint\|hash" src/domain/idempotency.ts src/server/routes.ts` prints nothing today. After your change it shows the comparison.

3. **Make stale cursors fail loudly.**
   Goal: when the cursor's row can't be found, throw an error, or seek by `(createdAt, id)` instead of by array index. Also stop issuing a `nextCursor` when nothing follows.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {pageByCreatedAt,encodeCursor}=await import('./src/domain/cursorPagination.ts');const rows=[1,2,3,4].map(i=>({id:'p'+i,createdAt:'2026-07-0'+i}));console.log(pageByCreatedAt(rows,{cursor:encodeCursor({id:'gone',createdAt:'2026-07-09'}),limit:2}).data.map(r=>r.id))"` prints `[ 'p4', 'p3' ]` (page one again) today.

4. **Put an actor on audit events.**
   Goal: add `actorMemberId` to `Event` and set it in `createPaymentRoute`.
   **Check:** `grep -n "actor" src/domain/types.ts` prints nothing today.

5. **Compare key hashes in constant time.**
   Goal: use `timingSafeEqual` in `verifyApiKey`, the same way `src/domain/webhooks.ts:22-24` already does.
   **Check:** `grep -n "timingSafeEqual" src/domain/apiKeys.ts` prints the import and the call.

6. **Read the role matrix.**
   Goal: predict which roles can create API keys, then confirm your answer.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {can}=await import('./src/domain/rbac.ts');console.log(['owner','admin','developer','viewer'].map(r=>r+':'+can({role:r},'api_keys.create')).join(' '))"` prints `owner:true admin:true developer:false viewer:false`.
