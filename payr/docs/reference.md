# Payr — Pattern Reference

Patterns actually used (or conspicuously absent), anchored to real lines. Read with `docs/traces/`.

---

## 1. Permission check as the handler's first line

- **What**: all three routes open with `requirePermission` (`src/server/routes.ts:23,66,74`);
  role→permission table at `src/domain/rbac.ts:16-21`.
- **Why**: authorization before any read/write; additive permission lists per role.
- **Classic junior mistake**: checking permissions after fetching data (leaks existence via error
  differences), or forgetting entirely — see planr for the counterexample.
- **Exercise (system design)**: `member` arrives pre-trusted. Trace backwards: what code would have
  to exist to *produce* a trustworthy `Member` from a request? (Sessions or `verifyApiKey` — the
  latter exists, unwired.)

## 2. Idempotency by response replay

- **What**: required header, org-scoped replay cache, 24h TTL (`routes.ts:24-28,61`;
  `src/domain/idempotency.ts`).
- **Why**: network retries must not double-charge — the defining correctness property of a
  payments API.
- **Classic junior mistake(s)**: get→work→set (racy — the check and claim must be atomic); not
  fingerprinting the request (key reuse with different params silently replays the wrong response);
  treating the TTL as a cache knob when it's a business rule.
- **Exercise (business logic)**: write the exact sequence of two concurrent requests that yields
  two payments and one idempotency record (`routes.ts:27,49,61`).

## 3. Cursor pagination with compound tiebreak

- **What**: opaque base64url `(createdAt|id)` cursor, descending sort, fixed limit
  (`src/domain/cursorPagination.ts`; used at `routes.ts:79`).
- **Why**: stable under inserts, unlike offset pagination.
- **Classic junior mistake**: paginating on a non-unique column without a tiebreak (skips/dupes at
  boundaries); anchoring by equality so deleted anchors or changed filters silently restart from
  page one (`cursorPagination.ts:19`).
- **Exercise (data modeling)**: write the SQL WHERE clause that replaces the `findIndex` anchor,
  and the index that serves it.

## 4. Event log as unconsumed outbox

- **What**: every payment write appends a typed `Event` (`routes.ts:50-59`; `types.ts:71-80`).
  Nothing reads `store.events`.
- **Why it exists**: audit trail + the intended source for webhook fan-out (trace 04).
- **Classic junior mistake**: emitting events after the transaction (crash = charged but no event),
  or — as here — building both halves (emitter, delivery scheduler) and never the pipe between.
- **Exercise (system design)**: design the worker loop: query, claim, deliver, record
  `WebhookDelivery`. What stops two workers delivering the same event?

## 5. Timestamped HMAC webhook signatures

- **What**: HMAC-SHA256 over `timestamp.payload`, constant-time compare
  (`src/domain/webhooks.ts:12-25`).
- **Why**: receivers authenticate senders; timestamp binds the signature to a moment.
- **Classic junior mistake**: `===` on signatures (timing); forgetting to *check* the timestamp
  freshness — the signature includes it, the verifier never inspects it, so replays verify forever
  (`webhooks.ts:16-25`).
- **Exercise (business logic)**: add (on paper) the tolerance check; what clock skew do you allow
  and what attack window does that leave?

## 6. Retry ladder as data

- **What**: `retryDelaysMs` array + attempt counter (`webhooks.ts:4-10,34-50`).
- **Why**: backoff policy visible and editable in one place.
- **Classic junior mistake**: encoding "gave up" and "succeeded" as the same state
  (`nextRetryAt: null` for both — `webhooks.ts:48`); no dead-letter/disable path.
- **Exercise (data modeling)**: add the minimal column(s) to `WebhookDelivery` (`types.ts:91-99`)
  that make "delivered", "retrying", "exhausted" distinct queryable states.

## 7. Hash-not-store secrets (API keys)

- **What**: SHA-256 hash + display prefix; plaintext returned once (`src/domain/apiKeys.ts:9-41`).
- **Why**: DB leak ≠ credential leak; deterministic hash keeps verification a simple indexed lookup.
- **Classic junior mistake**: copying this unsalted pattern to low-entropy secrets (passwords);
  or comparing hashes non-constant-time while the same repo does it right elsewhere
  (`apiKeys.ts:40` vs `webhooks.ts:24`).
- **Exercise (TypeScript)**: `CreatedApiKey` (`apiKeys.ts:4-7`) separates the one-time plaintext
  from the persistent record *in the type*. Why is that better than a `plaintext?: string` field
  on `ApiKey`?

## 8. Integer cents for money

- **What**: `amount: number` positive int cents (`routes.ts:9`, `types.ts:50`).
- **Why**: float dollars corrupt sums; ints are exact below 2^53.
- **Classic junior mistake**: summing across currencies because the type doesn't couple amount to
  currency (`analytics.ts:16` — nothing groups by `currency`); ignoring zero-decimal currencies.
- **Exercise (data modeling)**: design the `Money` value type (amount + currency) and list every
  signature in `analytics.ts` that changes.

## 9. Derived-metrics naming discipline — conspicuously absent

- **What**: `netVolume` doesn't subtract refund amounts, `successfulPayments` counts refunded
  charges, `newCustomers` counts *active* customers (`analytics.ts:15-19`; full autopsy in trace 05).
- **Classic junior mistake**: shipping a number whose name encodes a claim the math doesn't make.
- **Exercise (business logic)**: for each of the four tiles, write the one-sentence definition the
  current code actually implements, then the definition the name promises.

## 10. Validation at the boundary

- **What**: body schema with defaults (`routes.ts:8-14`); query objects trusted by type alone
  (`routes.ts:65,73`).
- **Same body-yes-query-no asymmetry as planr and bookr** — a workspace-wide theme.
- **Exercise (TypeScript)**: `metadata: z.record(z.string()).default({})` — what are `z.input` and
  `z.output` of this schema, and which one should the route's `body: unknown` doc reference?

## 11. Test structure

- **What**: vitest colocated; three test files (`webhooks`, `cursorPagination`, `apiKeys`) — all
  pure-function modules. `routes.ts` and `analytics.ts` — the money paths — have none.
- **Classic junior mistake**: the payr-specific version of coverage-follows-testability: the
  cryptographic and pagination *utilities* are tested; the *money semantics* aren't.
- **Exercise (testing)**: of the ten missing tests in `docs/syllabus.md` module 5, which three
  would you write first the day before a launch?

---

## TypeScript audit

Genuinely constraining:

| Site | Why it's real |
|------|---------------|
| `Permission` union + `Record<Role, Permission[]>` (`rbac.ts:3-21`) | adding a role forces a permission list; typo'd permission is a compile error |
| `createPaymentSchema` (`routes.ts:8-14`) | runtime boundary; `amount` int+positive is a real money guard |
| `pageByCreatedAt<T extends { createdAt; id }>` (`cursorPagination.ts:15`) | structural generic reused across row types |
| `CreatedApiKey` split (`apiKeys.ts:4-7`) | one-time plaintext lives outside the persisted record type |
| `(["test","live"] as const)` (`DashboardHome.tsx:15`) | literal narrowing for the toggle |
| `Event.type` union (`types.ts:74`) | event names are closed-set, not strings |

Decorative or leaky:

| Site | The hole |
|------|----------|
| `currency: z.string().length(3)` (`routes.ts:10`) | shape not semantics; `"zzz"` passes; amount+currency never coupled |
| `retryDelaysMs[attemptNumber - 1]` (`webhooks.ts:41`) | indexes past the array; tsconfig lacks `noUncheckedIndexedAccess` (checked: `tsconfig.json:2-11`), so the type says `number` and lies — the `&& delay` guard at line 48 is what actually saves it |
| `decodeCursor` return type (`cursorPagination.ts:10-13`) | declares `{ createdAt: string; id: string }` but garbage input yields `undefined` fields |
| `query.status?: string` (`routes.ts:73`) | free string compared to a status union; typos return empty pages |
| `WebhookEndpoint.events: string[]` (`types.ts:86`) | subscriptions are free strings while `Event.type` is a union — the two never meet in the types |
| `Event.payload: Record<string, unknown>` (`types.ts:75`) | same untyped-payload pattern as planr's WorkspaceEvent |
| `headers: Record<string, string>` (`routes.ts:22`) | case-sensitivity of header keys is a runtime convention the type can't state |

## Data modeling audit

Implied schema (entities in `src/domain/types.ts`; no real DB):

```
organizations(id PK, name, slug, billing_email, plan)
members(id PK, user_id, org_id FK→organizations, role)
api_keys(id PK, org_id FK, key_prefix, key_hash UNIQUE, type, mode, created_by FK→members,
         last_used_at NULL, revoked_at NULL)
customers(id PK, org_id FK, name, email, phone NULL, metadata jsonb, created_via)
payments(id PK, org_id FK, mode, customer_id FK→customers NULL, amount int, currency char(3),
         status, payment_method_type, card_last_four NULL, card_brand NULL,
         idempotency_key, failure_reason NULL, failure_code NULL, metadata jsonb, created_at)
refunds(id PK, payment_id FK→payments, amount int, reason, status)
events(id PK, org_id FK, type, payload jsonb, api_version, idempotency_key NULL, ip_address, created_at)
webhook_endpoints(id PK, org_id FK, url, events text[], secret, status)
webhook_deliveries(id PK, endpoint_id FK, event_id FK, status_code NULL, response_body NULL,
                   next_retry_at NULL, attempt_number)
```

**Choices worth studying**

- `payments.mode` on every row (`types.ts:48`): live/test data co-tenanted in one table, separated
  by predicate (`routes.ts:68,76`). Stripe does this too. Cost: every query must remember the
  predicate; one forgotten `mode` filter mixes test charges into revenue. A `CHECK`-partitioned or
  separate-schema design trades convenience for safety.
- `payments.idempotency_key` stored on the row (`types.ts:56`) *and* a separate idempotency store —
  duplicated truth. The unique constraint that matters (`UNIQUE (org_id, idempotency_key)`) is on
  neither.
- `Refund` as a separate table (right — partial/multiple refunds per payment) that **no code
  reads or writes**; `PaymentStatus` meanwhile encodes refund state on the payment
  (`partially_refunded`) — two overlapping representations, zero synchronization code.
- `WebhookDelivery.attempt_number` + `next_retry_at` model retries but no terminal status column
  (trace 04) — states "delivered" and "exhausted" are indistinguishable.
- `Event.ip_address` non-null (`types.ts:78`) populated from a spoofable header (`routes.ts:57`).
- No `updatedAt`/version anywhere; no soft-delete; `customers.email` not unique per org.

**Missing constraints and indexes**

- `UNIQUE payments(org_id, idempotency_key)` — the DB-level backstop for the race in trace 06.
- `UNIQUE api_keys(key_hash)`; index for verify-time lookup.
- `CHECK (amount > 0)`; `CHECK (refunds.amount <= payment.amount)` needs a trigger or app logic —
  where would you put it?
- Indexes for the live queries: `payments(org_id, mode, created_at DESC, id DESC)` (list route),
  `payments(org_id, mode, status, created_at)` (metrics), `webhook_deliveries(next_retry_at)`
  (worker poll).

**Easy vs painful queries under this model**

- Easy: org-scoped payment lists and windows (everything denormalized onto the payment row);
  event audit by org.
- Painful: true net revenue (needs the unused refunds join); "new customers" correctly (needs
  min(created_at) per customer — no index supports it); webhook delivery health (no terminal
  status to GROUP BY); anything per-currency (currency is a column but no query respects it).
