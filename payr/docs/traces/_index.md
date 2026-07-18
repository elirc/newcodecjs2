# Payr — Flow Index

Every meaningful request/event path. Payr has no HTTP wiring or DB: `src/server/routes.ts` exports
three handlers over a `PayrStore` of in-memory arrays; the webhook and API-key modules model a
delivery worker and key service that no route invokes. Trace "DB queries" sections show the SQL the
array operations stand in for.

Unlike its siblings, payr calls `requirePermission` in **every** route — use it as the positive
example when studying planr/blockr.

## All flows

| NN | Flow | Kind | Tier | One-liner |
|----|------|------|------|-----------|
| 01 | [API key lifecycle](01-api-key-lifecycle.md) | Domain service (orphan) | 1 | Generate `sk_live_…`, store hash + prefix, verify, revoke — no route calls it |
| 02 | [Dashboard UI](02-dashboard-ui.md) | UI page | 1 | Client-side metrics over 1,000 seeded payments with a test/live toggle |
| 03 | [List payments](03-list-payments.md) | GET handler | 2 | Org+mode scoped list with cursor pagination over (createdAt, id) |
| 04 | [Webhook delivery lifecycle](04-webhook-delivery.md) | Worker (orphan) | 2 | Match subscription → HMAC-sign → schedule retries with backoff |
| 05 | [Dashboard metrics](05-dashboard-metrics.md) | GET handler | 2 | Gross/net volume, counts, and time-bucketed series — the money math |
| 06 | [Create payment](06-create-payment.md) | POST handler | 2 | Permission → idempotency replay → validate → append payment + event |

## Suggested reading order (simplest → hardest)

1. **01 api keys** — small, self-contained, mostly correct; learn the hash-not-store pattern.
2. **02 dashboard UI** — see what the numbers *look* like before auditing how they're computed.
3. **03 list payments** — cursor pagination: the invariants and the restart-from-top failure.
4. **04 webhook delivery** — retry math and signature verification; find where it gives up silently.
5. **05 metrics** — every aggregate here has a money-correctness question; slow reading required.
6. **06 create payment** — idempotency-by-replay and its two races; the repo's core write.

## Tier rationale

- **05 & 06 (Tier 2)**: money/amounts. The metrics flow is a *particularly instructive bad example*
  of business-logic correctness (refunds, currencies, naming); create-payment is the canonical
  idempotency study.
- **03 (Tier 2)**: pagination invariants (stability, tiebreaks, cursor invalidation) — a
  particularly good data-modeling example, with one sharp edge.
- **04 (Tier 2)**: external integration: signing, replay protection (absent), retry/backoff with a
  silent terminal state.
- **01–02 (Tier 1)**: narrative; 01 is the repo's best-behaved module.
