# Payr Senior Engineer Journal

## Day 1: This Is Not A Payment Processor

Payr is the dashboard and admin layer around mock payment data. That scope matters. We are not implementing card networks, settlement, or risk systems. We are implementing the product surface engineers interact with: payments, customers, API keys, logs, webhooks, and analytics.

The strongest learning value is in boring correctness:

- idempotency
- role checks
- audit trails
- pagination
- dense UI state

## Day 2: RBAC Lives On The Server

The UI should hide buttons a user cannot use, but that is a courtesy. The server is the lock.

`src/domain/rbac.ts` maps roles to permissions:

```ts
can(member, "api_keys.revoke")
```

Every route that mutates data should check permissions before touching the store. This keeps future UI changes from accidentally becoming security changes.

## Day 3: Idempotency Is A Product Contract

Duplicate payment creation is one of the classic payment-system bugs. Payr requires an `Idempotency-Key` for `POST /api/payments`.

The learning implementation stores the first response for 24 hours:

```ts
const replay = idempotency.get(orgId, key);
if (replay) return replay.response;
```

In production, this needs atomic "reserve or read" semantics so two simultaneous requests with the same key cannot both create payments.

## Day 4: Cursor Pagination Is A Habit

Offset pagination seems easy until new rows arrive while the user pages through data. Payr uses a compound cursor shaped from `(createdAt, id)`.

That gives stable ordering even when two payments share a timestamp.

## Day 5: Audit Events Are Immutable

Payments and refunds can change status. Events should not. An event records what happened at a point in time with a payload snapshot. That makes the event log trustworthy during debugging.

Webhooks then deliver those events to customer endpoints with retries and signatures.

## Code Review Checklist

- Are secret keys hashed and only shown once?
- Does every handler check organization membership and permission?
- Is idempotency checked before creating a payment?
- Are audit events appended for state changes?
- Are live and test mode records isolated?

## Enterprise Readiness Addendum

The second pass adds:

- `apiKeys.ts` for one-time plaintext key creation, hashing, verification, and revocation.
- `webhooks.ts` for HMAC signatures, wildcard event matching, and retry scheduling.
- `cursorPagination.ts` for reusable compound-cursor paging.

These are deliberately small modules because production payment dashboards need behavior that is easy to review under pressure. A secret key leak, duplicate page, or invalid webhook signature is the kind of bug that gets escalated quickly.

The new tests focus on those escalation paths: key revocation, signature verification, wildcard delivery subscriptions, retry timing, and cursor stability.
