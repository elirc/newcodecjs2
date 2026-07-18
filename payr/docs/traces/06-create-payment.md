# Flow: Create payment

Entry point:        POST /api/payments (+ `Idempotency-Key` header) → `createPaymentRoute` (`src/server/routes.ts:22-63`)
Auth/middleware:    `requirePermission(member, "payments.write")` (`routes.ts:23`) — first line, before anything else. The `member` object itself is passed in pre-authenticated; there is no session/API-key resolution modeled (note `ApiKey` + `verifyApiKey` exist, unwired — trace 01).
Validation:         `createPaymentSchema` (`routes.ts:8-14`): `amount` positive int (cents — correct), `currency` any 3 chars (`"zzz"` passes; no ISO-4217 check), `customerId` nullable but never verified to exist or belong to the org, `mode` enum, `metadata` string record with default. What SHOULD be rejected but isn't: unknown currency, foreign/nonexistent `customerId`, absurd amounts (no upper bound), zero-decimal-currency amounts (JPY 1050 means ¥1050 not ¥10.50 — no per-currency decimal rules).
Business logic:     1. Permission (`routes.ts:23`).
                    2. Idempotency key required from headers (`routes.ts:24-25`) — good; Stripe makes it optional, requiring it is defensible and stricter.
                    3. Replay check BEFORE validation (`routes.ts:27-28`) — see Deep Dive.
                    4. Parse body (`routes.ts:30`).
                    5. Construct payment — status hardcoded `"succeeded"`, card details hardcoded 4242/visa (`routes.ts:38-41`): there is no processor call, no `pending` state, no failure path. The entire `PaymentStatus` lifecycle (`types.ts:5`) is unreachable except `succeeded`.
                    6. Append payment + `payment.created` event (`routes.ts:49-59`).
                    7. Store idempotency record (`routes.ts:61`).
                    Invariants: one payment per (org, idempotency key) — holds in a single process, races across processes; event written iff payment written — holds only because everything is synchronous in-memory; amount immutable/positive — schema-enforced.
DB queries:         The real transaction:
                    `BEGIN; INSERT INTO idempotency_records (org_id, key, ...) VALUES (...) ON CONFLICT DO NOTHING;` (claim the key first!) `INSERT INTO payments (...); INSERT INTO events (...); COMMIT;`
                    The in-memory order is get → work → set, which is the racy version — the SQL's claim-first shape is the fix.
Side effects:       Event appended to `store.events` (`routes.ts:50-59`) — an outbox with no consumer: no webhook fan-out happens (trace 04's worker doesn't exist), so `payment.created` never reaches any endpoint. `ipAddress` recorded from `x-forwarded-for` verbatim (`routes.ts:57`) — that header is client-controlled and comma-joined by proxies; storing it raw as "the" IP is an audit-integrity issue.
Response:           The `Payment`. Errors: bare `Error` for missing key (`routes.ts:25`), `Missing permission` (`rbac.ts:29`), `ZodError` — no 400/401/409 mapping.
Failure modes:      - **Replay with a different body**: second request, same key, different `amount` → returns the *original* payment silently (`routes.ts:27-28`). Stripe returns an error on key-reuse-with-different-params; silence here means a client bug (key reuse) produces confidently wrong results. The record has what's needed to detect it (compare request hash) but doesn't store one.
                    - **Replay of an invalid request**: because the replay check precedes `parse`, a malformed body with a used key returns 200-with-payment instead of 400 — validation is unreachable on the replay path. Argue both sides, then pick (Stripe validates first).
                    - **Get→work→set race**: two concurrent first-requests with the same key both miss at (`routes.ts:27`), both create payments, both push events; last `set` wins (`idempotency.ts:30` is a plain Map.set). Result: two payments, one replay record — the exact failure idempotency exists to prevent, present in the idempotency implementation. Single-threaded JS with no awaits makes it unobservable here; translate to any real deployment and it's live.
                    - Idempotency records expire after 24h (`idempotency.ts:28`): a client retrying a network-failed charge 25h later double-charges. TTL for *payment* keys is a business decision, not a cache default.
Why it's built this way: The skeleton — permission, required key, replay, validate, write, event, record — is the right order of concerns for a payments API, and it's the only route in all five projects that gets auth, tenancy, validation, *and* idempotency into one handler. The Deep Dive issues are all "the last 20%" — which for money code is the part that matters.
Focus-area notes:   - **Business logic (money)**: enumerate the differences between this and Stripe's documented idempotency semantics (key scope, param-mismatch behavior, TTL, error replay). Each difference is a potential incident.
    - **System design**: `store.events` is a transactional outbox in embryo. What consumes it, when, and what marks an event delivered? (Nothing, never, nothing — connect trace 04.)
    - **TypeScript**: `z.record(z.string()).default({})` (`routes.ts:13`) — schema-level defaulting; the parsed type has `metadata` non-optional while the wire type allows absence. Know the `z.input` vs `z.output` distinction this creates.
    - **Testing**: no test file for routes. The double-key race and replay-mismatch cases are the two highest-value missing tests in payr.

## Deep Dive

```ts
// src/server/routes.ts:22-63 (abridged)
requirePermission(member, "payments.write");             // (A)
const idempotencyKey = headers["idempotency-key"];       // (B)
if (!idempotencyKey) throw new Error("Idempotency-Key header is required");

const replay = store.idempotency.get(member.orgId, idempotencyKey);   // (C)
if (replay) return replay.response;

const input = createPaymentSchema.parse(body);           // (D)
const payment: Payment = { ..., status: "succeeded", ... };           // (E)

store.payments.push(payment);                            // (F)
store.events.push({ ..., payload: { payment }, ... });   // (G)
store.idempotency.set(member.orgId, idempotencyKey, payment);         // (H)
return payment;
```

- **(A)** Authorization before any state read — the correct first line. Compare planr's `patchIssue`
  (no check at all) to feel the difference a single line makes.
- **(B)** Header lookup is case-sensitive on a plain object; real HTTP stacks normalize to
  lowercase, so this works by convention. Note the key is not validated for length/format —
  a 10MB header value becomes a Map key.
- **(C)** Replay scoped by `member.orgId` — keys can't collide across tenants. Right. The two
  design flaws: replay precedes (D) (invalid bodies replay fine), and no request-fingerprint is
  stored, so key-reuse-with-different-params silently returns the wrong payment.
- **(D)** After this line `input` is honest. Everything schema-shaped is trustworthy; everything
  *semantic* (currency validity, customer ownership) is not — schemas check shape, not references.
- **(E)** The processor isn't just mocked, it's *absent*: success is unconditional. Every
  downstream consumer of `status` (metrics trace 05) therefore sees a world where payments never
  fail — the seed generator (`seedGenerator.ts:3`) fabricates failures the API could never produce.
  When fixtures can represent states production code can't create, tests validate fiction.
- **(F)/(G)** Payment and event appended back-to-back — atomic only because JS is single-threaded
  and this is memory. In SQL these are two INSERTs that *must* share a transaction; the event is
  the outbox row for webhook fan-out (trace 04). Crash between F and G in a real system = charged
  customer, no event, no webhook, no reconciliation trail.
- **(H)** The idempotency record is written **last**. If (D) throws, no record — a failed request
  can be retried with the same key: correct. But it also means the window (C)→(H) is open for the
  concurrent-duplicate race described above. Claim-the-key-first (INSERT ... ON CONFLICT at (C))
  closes it, at the cost of needing an "in-flight" state. There is no ordering of these lines that
  fixes the race without changing the store's API — understand *why* (the check and the claim must
  be one atomic operation, not two).
