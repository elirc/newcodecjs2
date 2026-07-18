# Bookr Senior Engineer Journal

## Day 1: The Availability Engine Is The Product

The public page is simple: choose a date, choose a slot, submit details. The hard work is deciding which slots are safe to show.

The engine in `src/domain/availabilityEngine.ts` takes four inputs:

- host availability rules
- existing Bookr bookings
- external busy blocks
- invitee timezone

It returns display-ready slots, but the stored `startUtc` and `endUtc` remain UTC. That separation prevents a common scheduling bug: treating display strings as source-of-truth data.

## Day 2: Booking Is A Race

The user sees a slot at 3:00 PM. Another user may see the same slot. The important rule is that the final submit must re-run availability inside the critical section.

The learning version models that critical section as a `SlotLock`.

```ts
await lock.withSlotLock(eventType.id, startUtc, async () => {
  assertSlotStillAvailable();
  createBooking();
});
```

In production, that lock could be a Postgres transaction with row locks or a Redis lock. The shape matters more than the backing technology.

## Day 3: Calendar Integrations Need Boundaries

Google and Outlook are not domain logic. They are external systems. The app should ask a `CalendarGateway` for busy blocks instead of importing provider SDKs everywhere.

That gives us a clean seam for tests:

```ts
const gateway: CalendarGateway = {
  listBusyBlocks: async () => [{ startUtc, endUtc, source: "google" }],
  createEvent: async () => ({ externalId: "evt_123" })
};
```

## Day 4: DST Is A Requirement, Not Trivia

Timezone bugs are product bugs. The docs call out spring-forward, fall-back, and international date-line cases because those are where naive arithmetic fails.

Junior engineers should pay special attention to these rules:

- Availability rules are defined in the host's timezone.
- Slots are stored in UTC.
- Slots are displayed in the invitee's selected timezone.
- Buffers are applied around busy blocks before subtraction.

## Day 5: Emails And Webhooks Are Side Effects

A booking write should be fast and reliable. Confirmation emails, reminders, and webhooks should be queued after the booking commits. The service returns the booking, then downstream jobs handle delivery and retries.

## Code Review Checklist

- Does booking creation re-check the slot?
- Are all persisted times UTC?
- Are buffers applied before returning slots?
- Can an external calendar failure degrade gracefully?
- Is cancellation modeled as a status change instead of a hard delete?

## Enterprise Readiness Addendum

The second pass adds three production-readiness modules:

- `slotLock.ts` models the critical section around a time slot.
- `idempotency.ts` prevents retry storms from creating duplicate bookings.
- `notificationJobs.ts` separates durable side effects from the booking transaction.

The key enterprise lesson is that booking creation should commit one piece of truth first. Email, reminders, webhooks, and external calendar writes should be queued and retried with their own observability.

The tests now cover slot subtraction, overlap detection, duplicate booking prevention, and notification job planning.
