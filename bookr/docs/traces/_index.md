# Bookr — Flow Index

Every meaningful request/event path. Bookr has no HTTP wiring or DB: `src/server/routes.ts` exports
two handler functions over a `BookrContext` of in-memory arrays; supporting modules (idempotency,
slot lock, calendar gateway, notification jobs) model production infrastructure. Trace "DB queries"
sections show the SQL each array operation stands in for.

## All flows

| NN | Flow | Kind | Tier | One-liner |
|----|------|------|------|-----------|
| 01 | [Cancel booking](01-cancel-booking.md) | Domain fn (orphan) | 1 | Pure status transition to `cancelled`; no route calls it |
| 02 | [Idempotency lookup](02-idempotency-lookup.md) | Infra (orphan) | 1 | TTL'd response cache keyed by `userId:key`; never wired to a route |
| 03 | [Notification job planning](03-notification-planning.md) | Job planner (orphan) | 1 | Booking → confirmation/reminder/webhook job list; never called |
| 04 | [UI booking flow](04-ui-booking-flow.md) | UI page | 1 | Client-side slot picking against hardcoded dates; submit is an `alert` |
| 05 | [Availability query](05-availability-query.md) | GET handler | 2 | Expand weekly rules + overrides into slots, subtract busy blocks with buffers |
| 06 | [Create booking](06-create-booking.md) | POST handler | 2 | Lock the slot → revalidate availability inside the lock → append booking |

## Suggested reading order (simplest → hardest)

1. **01 cancel** — six lines; learn the domain vocabulary.
2. **02 idempotency** — a clean little cache with a TTL; note who calls it (nobody).
3. **03 notification planning** — jobs-as-data with a discriminated union.
4. **04 UI flow** — see what the client sends before studying what the server does with it.
5. **05 availability** — the time-math core; the repo's biggest correctness questions live here.
6. **06 create booking** — concurrency: the lock/revalidate pattern and its limits.

## Tier rationale

- **05 (Tier 2)**: multi-step business logic with invariants (no double-booking, respect notice
  windows and buffers) and the repo's most consequential bug class: timezone handling. Also
  external-integration shaped (busy blocks from calendar providers).
- **06 (Tier 2)**: concurrency (lock + revalidate), an invariant-critical write, and a genuine
  wrong-output bug worth finding yourself before reading the Deep Dive.
- **01–04 (Tier 1)**: single-step logic — but 01/02/03 together teach the repo's defining system
  design fact: the production-shaped modules (cancel, idempotency, jobs, calendar sync) all exist
  and none of them are connected to the booking pipeline.
