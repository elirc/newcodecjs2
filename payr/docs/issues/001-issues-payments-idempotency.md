# Issues — Payments and idempotency (`src/server/routes.ts:8-63`, `src/domain/idempotency.ts`)

Order is randomized. Triage each: assign a severity (blocker / major / minor / nit) and one
sentence of reasoning in your own `NNN-my-triage.md` before consulting the reviewer.

1. **Replay before validation** — `src/server/routes.ts:27-30` — the idempotency lookup and early
   return occur before `createPaymentSchema.parse` runs.
2. **Currency value set** — `src/server/routes.ts:10` — `currency` accepts any 3-character string.
3. **IP address source** — `src/server/routes.ts:57` — the event's `ipAddress` is taken directly
   from the `x-forwarded-for` header with a localhost fallback.
4. **Customer reference** — `src/server/routes.ts:11,35` — `customerId` is stored without checking
   that the customer exists or belongs to the member's org.
5. **Unconditional success** — `src/server/routes.ts:38` — every created payment has
   `status: "succeeded"`; no other `PaymentStatus` value is reachable through this route.
6. **Key reuse with different parameters** — `src/server/routes.ts:27-28` — a second request with
   the same idempotency key and a different body returns the first payment.
7. **Get-then-set window** — `src/server/routes.ts:27` and `src/server/routes.ts:61` with
   `src/domain/idempotency.ts:12-32` — the replay check and the record write are separate
   operations with the payment creation between them.
8. **Card fields** — `src/server/routes.ts:40-41` — `cardLastFour` and `cardBrand` are hardcoded
   to `"4242"` and `"visa"`.
9. **Idempotency TTL** — `src/domain/idempotency.ts:28` — records expire 24 hours after creation.
10. **Expired record cleanup** — `src/domain/idempotency.ts:15-17` — expired records are removed
    only when their key is read again.
11. **Key format** — `src/server/routes.ts:24` — the idempotency key's length and character set
    are not constrained.
12. **Amount bounds** — `src/server/routes.ts:9` — `amount` has no upper bound and no
    per-currency decimal handling.
13. **Duplicate key storage** — `src/domain/types.ts:56` with `src/server/routes.ts:42,61` — the
    idempotency key is stored both on the payment row and in the idempotency store, with no
    uniqueness rule on either.
14. **Error taxonomy** — `src/server/routes.ts:25` and `src/domain/rbac.ts:29` — missing header,
    missing permission, and schema failures all surface as thrown errors with no status mapping.
15. **Event consumer** — `src/server/routes.ts:50-59` — events are appended to `store.events` and
    no code reads that array.
