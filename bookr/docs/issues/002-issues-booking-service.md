# Issues — Booking service and concurrency (`src/domain/bookingService.ts`, `src/domain/slotLock.ts`, `src/server/routes.ts:40-57`)

Order is randomized. Triage each: assign a severity (blocker / major / minor / nit) and one
sentence of reasoning in your own `NNN-my-triage.md` before consulting the reviewer.

1. **Lock scope** — `src/domain/slotLock.ts:3-4` — the lock set lives in process memory of a
   single `InMemorySlotLock` instance.
2. **endUtc selection** — `src/domain/bookingService.ts:47` — the created booking's `endUtc` is
   read from `slots[0]` while the membership check at line 35 matches `input.startUtc` anywhere in
   the list.
3. **Idempotency key absence** — `src/server/routes.ts:6-14` — `bookingSchema` has no idempotency
   field and `BookingIdempotencyStore` (`src/domain/idempotency.ts:8`) has no callers.
4. **Contention behavior** — `src/domain/slotLock.ts:8-9` — a second caller for a locked key
   receives a thrown error; no queueing or retry exists.
5. **startUtc format** — `src/server/routes.ts:8` — `startUtc` is validated only as a string and
   flows into `Date.parse` arithmetic.
6. **Pending bookings without exits** — `src/domain/bookingService.ts:48` — bookings created with
   status `pending` have no code path that confirms, rejects, or expires them.
7. **Lock key granularity** — `src/domain/slotLock.ts:7` — the lock key is the exact
   `eventTypeId:startUtc` string, so bookings at different start times that overlap in time take
   different locks.
8. **Missing creation timestamp** — `src/domain/types.ts:52-66` — `Booking` has no `createdAt` or
   other write-time metadata.
9. **Post-write steps** — `src/server/routes.ts:46-56` — after `createBooking` returns, the route
   performs no notification planning, calendar event creation, or webhook delivery.
10. **Slot equality by string** — `src/domain/bookingService.ts:35` — the requested start is
    matched against slot starts by exact string comparison rather than instant comparison.
11. **cancelBooking persistence** — `src/domain/bookingService.ts:60-62` — the function returns a
    modified copy, has no callers, and nothing writes the result into `BookingStore`.
12. **Status transition checks** — `src/domain/bookingService.ts:60-62` — a booking of any current
    status, including `cancelled`, can be passed through `cancelBooking` again.
13. **Meeting URL** — `src/domain/bookingService.ts:51` — `meetingUrl` is set to null for all
    bookings including those whose event type has `locationType: "google_meet"`.
14. **Error-to-response mapping** — `src/domain/bookingService.ts:36` and
    `src/domain/slotLock.ts:9` — availability failure and lock contention both surface as generic
    thrown `Error`s distinguished only by message text.
