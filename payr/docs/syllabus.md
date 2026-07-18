# Payr — Study Syllabus

Ordered by dependency. Companions: `docs/traces/`, `docs/reference.md`, `docs/issues/` (triage
exercise — do NOT read `severity-list.md`).

Payr's curriculum in one line: **money code is named-claims code — audit every metric name and
every idempotency promise against the math.**

---

## Module 1 — Data modeling: a payments schema

**Read**: `src/domain/types.ts` (all), `src/data/seedGenerator.ts`, then the "Data modeling audit"
in `docs/reference.md`.

**Principle**: payments schemas encode risk decisions: what's denormalized onto the payment row,
where refunds live, how test/live data are separated, and which uniqueness rules are load-bearing
(`(org_id, idempotency_key)` — nowhere enforced here).

**Self-check**:
1. `PaymentStatus` includes `partially_refunded` AND a `Refund` table exists — why is that
   double-representation dangerous? Which one does `analytics.ts` believe?
2. What single forgotten predicate mixes test data into revenue reports? Find both places it's
   remembered (`routes.ts:68,76`) and state the schema design that removes the risk.
3. Which unique constraint, if present, would make trace 06's race harmless?
4. Why does `WebhookDelivery` need a status column? List the states.

## Module 2 — TypeScript in practice

**Read**: `src/domain/rbac.ts` (union + Record exhaustiveness) → `src/domain/cursorPagination.ts:15`
(structural generic) → `src/domain/webhooks.ts:41` next to `tsconfig.json` (the missing
`noUncheckedIndexedAccess` — the type says `number`, runtime says `undefined`) →
`src/domain/apiKeys.ts:4-7` (secrets separated by type) → the audit tables in `docs/reference.md`.

**Principle**: `strict: true` is not the whole story. Payr is well-typed by this workspace's
standards and still has three places where the declared type and the runtime value part ways —
all at *indexes and boundaries*.

**Self-check**:
1. Enable `noUncheckedIndexedAccess` mentally: which lines in `webhooks.ts` and
   `cursorPagination.ts` stop compiling?
2. What's the difference between `z.input` and `z.output` of `createPaymentSchema`?
3. `WebhookEndpoint.events: string[]` vs `Event.type` union — write the type that makes
   subscriptions checkable at compile time, then explain why wildcards (`payment.*`) complicate it.

## Module 3 — Business logic: money invariants

**Read**: trace 06 (create payment — Deep Dive) → trace 05 (metrics — Deep Dive; hand-verify each
tile against the seed) → `src/domain/analytics.ts` line by line → trace 04 (webhook lifecycle).

**Principle**: enumerate the money invariants, then find their enforcement:

| Invariant | Enforced at |
|---|---|
| No double-charge on retry | `routes.ts:24-28,61` — single-process only; racy; no param fingerprint |
| Amount positive integer | `routes.ts:9` |
| Amounts summed only within a currency | nowhere (`analytics.ts:16-17`) |
| Net = gross − refunds | nowhere (`Refund` unused) |
| One payment per (org, key) | in-memory Map only; no unique constraint |
| Events accompany every payment | `routes.ts:49-59` (atomic only in-memory) |
| Webhooks eventually delivered or flagged | nowhere (no worker; silent exhaustion, `webhooks.ts:48`) |

**Self-check**:
1. Two concurrent POSTs, same org, same key, different amounts: how many payments, events, and
   idempotency records exist afterward? Which request's payment does a later replay return?
2. A $100 payment gets a $30 refund. What do grossVolume, netVolume, successfulPayments each
   report, and what *should* they?
3. Same key retried 25 hours later — what happens and which line decides it (`idempotency.ts:28`)?
4. Why does requiring the Idempotency-Key header (`routes.ts:25`) change client behavior compared
   to Stripe's optional key?

## Module 4 — System design

**Read**: `src/server/routes.ts` whole → trace 04 → re-read `codex.md` and check compliance →
compare the three sibling projects' route files (planr has no permission checks, bookr has no
tenancy problem because it's host-scoped, payr has both done right).

**Principle**: payr is the workspace's best-connected project — and still, half its modules are
severed limbs (webhooks worker, api keys, refunds). The maturity test of a design is not "does
each part exist" but "does data flow end-to-end": request → payment → event → delivery → retry →
terminal state. Here the flow stops at "event".

What a senior would restructure, in order: (1) unique constraint + claim-first idempotency;
(2) event consumer worker feeding `WebhookDelivery` rows; (3) terminal delivery status;
(4) currency-aware analytics reading `refunds`; (5) API-key authentication middleware producing
the `Member` that routes currently take on faith.

**Under 10x load**: `pageByCreatedAt` re-sorts the full array per page (O(n log n) per request);
metrics scan all payments per dashboard load; the idempotency Map grows unbounded between reads
(`idempotency.ts:15-17` only deletes on touch).

**Self-check**:
1. Draw the intended event pipeline and mark the missing segment.
2. Which of the three routes could be served from a replica, and what staleness would that
   introduce for the idempotency check?
3. Where exactly would API-key auth slot in, and which existing function does the lookup?

## Module 5 — Testing

**Read**: all three test files; note what they share (pure modules, happy paths + one good edge —
the pagination tie test at `cursorPagination.test.ts:5-26` is the best test in the workspace).

**Principle**: payr tests its utilities and not its promises. The promises — no double charge,
accurate money, eventual delivery — are exactly the untested set.

**The 10 highest-value missing tests** (name-only):
1. Concurrent same-key create → exactly one payment (currently fails conceptually; race).
2. Same key, different body → error, not silent replay (currently fails).
3. Replay path with invalid body → matches chosen policy (pins a decision that's currently accidental).
4. `netVolume` with a partial refund → gross − refund (currently fails; needs refunds plumbed).
5. Mixed-currency payments → per-currency metrics or explicit error (currently fails).
6. `successfulPayments` excludes fully-refunded charges (or the tile is renamed — pin the decision).
7. Webhook delivery attempt 6 → distinguishable exhausted state (currently unexpressible).
8. `verifyWebhookSignature` rejects stale timestamps (currently fails).
9. Malformed cursor → 400, not restart-from-top (currently fails).
10. `listPaymentsRoute` with `status: "succeded"` (typo) → 400, not empty page (currently fails).

**Self-check**:
1. Which three of these are pure-domain tests you could write today without new infrastructure?
2. What does the pagination tie test do that most junior-written pagination tests don't?
3. Why is "pin the decision" (tests 3, 6) a legitimate reason to write a test even when you're
   not sure what the right behavior is?

## Module 6 — Supporting topics

- **Auth**: RBAC done right (`rbac.ts`), identity production absent. Contrast all five projects:
  payr checks permissions but takes identity on faith; helpkit (sibling) has token *verification*;
  none has full auth. Synthesize the complete chain.
- **Security**: timing-safe compare (`webhooks.ts:24`) vs `===` (`apiKeys.ts:40`); spoofable
  `x-forwarded-for` (`routes.ts:57`); replayable signatures (no timestamp check). Three small
  lessons, one file apart.
- **Concurrency**: the idempotency race (module 3, q1) is payr's version of bookr's booking race —
  same shape (check-then-act), different resource. Name the general fix for both (atomic
  claim/constraint at the storage layer).
- **Performance**: sort-per-page pagination; unbounded Map; full-scan metrics. Which becomes a
  problem first at Stripe-scale write volume?

---

## After the syllabus

1. Triage `docs/issues/*` into `docs/issues/NNN-my-triage.md` (severity + one-sentence reasoning
   per issue). Do not open `docs/severity-list.md`.
2. Submit for grading (PROMPT 2); log misses in `docs/mistakes.md`.
