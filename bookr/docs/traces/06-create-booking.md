# Flow: Create booking

Entry point:        POST /api/bookings → `bookingRoute` (`src/server/routes.ts:40-57`) → `createBooking` (`src/domain/bookingService.ts:12-58`)
Auth/middleware:    None — invitees are anonymous, which is correct; but there's also no rate limit, no CAPTCHA-equivalent, and no idempotency key, so a double-clicked submit races itself (see Failure modes).
Validation:         `bookingSchema` (`routes.ts:6-14`): `name` non-empty, `email` format, `timezone`/`startUtc`/`eventTypeId` are bare strings. What SHOULD be rejected but isn't: non-ISO `startUtc` (flows into `Date.parse` → NaN math), non-IANA `timezone` (throws later in label formatting), unknown `eventTypeId` (throws bare `Error` from `mustFind` at `routes.ts:59-63` — should be a 404).
Business logic:     1. Resolve eventType → host → availability (`routes.ts:42-44`).
                    2. Acquire slot lock keyed `eventTypeId:startUtc` (`bookingService.ts:23`, `slotLock.ts:6-18`).
                    3. **Inside the lock**, recompute availability for the requested instant and require the requested start to be among the open slots (`bookingService.ts:24-37`).
                    4. Construct the booking; status = `pending` if the event type requires confirmation, else `confirmed` (`bookingService.ts:39-53`).
                    5. Append to the store (`bookingService.ts:55`).
                    Invariants: (a) no two overlapping confirmed/pending bookings for the host — enforced by re-validation inside the lock; (b) the booking's `[startUtc, endUtc)` equals the requested slot — **violated**, see Deep Dive; (c) booking must be within notice/future window — enforced via `withinBookingWindow` inside the revalidation.
DB queries:         In-memory. The real transaction:
                    `BEGIN; SELECT ... FROM bookings WHERE host_user_id = $1 AND tstzrange(start_utc, end_utc) && tstzrange($2, $3) FOR UPDATE; INSERT INTO bookings (...) VALUES (...); COMMIT;`
                    — or skip the lock entirely with an exclusion constraint:
                    `ALTER TABLE bookings ADD CONSTRAINT no_overlap EXCLUDE USING gist (host_user_id WITH =, tstzrange(start_utc, end_utc) WITH &&) WHERE (status IN ('confirmed','pending'));`
                    That constraint is the DB-level version of invariant (a); this repo enforces it only in code.
Side effects:       Store append only. Missing per the repo's own modules: no `planBookingCreatedJobs` call (no emails/webhooks — `notificationJobs.ts:8` is never invoked), no `CalendarGateway.createEvent` (host's calendar never learns; `meetingUrl` stays `null` at `bookingService.ts:51` despite `locationType: "google_meet"`), no idempotency record (`idempotency.ts` unwired).
Response:           The `Booking` object. Thrown errors: `ZodError`, `Missing record <id>`, `"Slot is no longer available"` (`bookingService.ts:36`), `"Slot is currently locked"` (`slotLock.ts:9`) — no mapping to 400/404/409/423.
Failure modes:      - Lock contention **throws** rather than waits (`slotLock.ts:8-9`): the second concurrent requester gets an error even if the first's booking ultimately fails validation and the slot stays free. Fail-fast is a legitimate choice for hot slots, but nothing retries.
                    - Lock is per-process memory (`slotLock.ts:4`): two server instances = no mutual exclusion at all. The DB exclusion constraint above is the fix that survives horizontal scaling.
                    - Lock key is `eventTypeId:startUtc` **exact string** (`slotLock.ts:7`): two *overlapping but different* starts (09:00 and 09:15 for a host with two event types, or after a slot-interval change) take different locks and race each other; only the revalidation read saves them, and only in a single process.
                    - Double-submit: same invitee, same slot, two rapid POSTs — first wins, second gets "no longer available" (or "locked"). Without an idempotency key the client can't distinguish "your booking succeeded, retry the *read*" from "someone else took it".
                    - Crash after `store.bookings.push` but before the (missing) notification step: in the real system this is why the outbox pattern exists — jobs must commit atomically with the booking.
Why it's built this way: Lock → revalidate → write is the classic recipe for check-then-act races, and putting the recheck *inside* the critical section (not before it) is the part juniors get wrong — this repo gets it right, and `bookingService.test.ts:8-36` actually tests the double-booking rejection. The weaknesses are all about scope: process-local lock, exact-match key, no persistence-level backstop.
Focus-area notes:   - **Business logic**: invariant (b) — find the wrong-endUtc bug yourself in `bookingService.ts:39-53` before reading below. It's one token.
    - **System design**: rank the three double-booking defenses (in-memory lock, in-lock revalidation, DB exclusion constraint) by which failure modes each survives. This repo has the middle one, half of the first, none of the last.
    - **Testing**: the concurrency test exists but exercises *sequential* calls (`await` first, then second) — the lock's contention path (`slotLock.ts:8-9`) is dead in tests. What would a real interleaving test need? (Two un-awaited promises + a deferred inside `action`.)
    - **TypeScript**: `SlotLock` as an interface (`bookingService.ts:4-6`) with the in-memory class as one implementation — the seam where a Redis/Postgres lock would plug in. Dependency inversion done right.

## Deep Dive

```ts
// src/domain/bookingService.ts:23-56
return input.lock.withSlotLock(input.eventType.id, input.startUtc, async () => {   // (A)
  const slots = getAvailableSlots({
    ...,
    bookings: input.store.bookings,        // (B)
    rangeStartUtc: input.startUtc,
    rangeEndUtc: input.startUtc,           // (C)
    nowUtc: input.nowUtc
  });

  if (!slots.some((slot) => slot.startUtc === input.startUtc)) {                   // (D)
    throw new Error("Slot is no longer available");
  }

  const booking: Booking = {
    id: crypto.randomUUID(),
    ...,
    startUtc: input.startUtc,
    endUtc: slots[0].endUtc,               // (E) ← the bug
    status: input.eventType.requiresConfirmation ? "pending" : "confirmed",        // (F)
    ...
  };

  input.store.bookings.push(booking);      // (G)
  return booking;
});
```

- **(A)** Everything between lock acquire and release is the critical section. The revalidation
  *must* be inside it: move (B)–(D) above (A) and two requests can both validate against the same
  pre-booking state, then both push. That reordering is the entire class of TOCTOU bugs.
- **(B)** Revalidates against live store state — the second booker sees the first booker's push.
  Note this only works because the push (G) happens synchronously inside the lock; an `await`
  between (D) and (G) would open the window again *if* the lock didn't serialize (and cross-process,
  it doesn't).
- **(C)** Range collapsed to a single instant — but `expandRulesToCandidateStarts` iterates by
  *day*, so this actually generates every slot of that whole day (`availabilityEngine.ts:45-62`,
  `cursor <= end` is true once). Cheap enough, but it's why (E) is possible: `slots` contains the
  full day, not just the requested slot.
- **(D)** Membership check by exact string equality on `startUtc`. The client must echo the ISO
  string byte-for-byte (it does — labels carry `startUtc` through, `BookingFlow.tsx:33`). A
  timezone-normalized-but-differently-formatted timestamp would be wrongly rejected: equality of
  *instants* vs equality of *strings*.
- **(E)** **`slots[0].endUtc` is the first slot of the day, not the matched slot.** Book the 10:00
  slot when the day starts at 09:00 and you get `startUtc: 10:00, endUtc: 09:30` — a negative-length
  booking. Downstream, `overlaps` (`availabilityEngine.ts:36-38`) with an inverted range matches
  *nothing*, so this malformed booking **doesn't block its own slot** — the next customer can book
  10:00 again, and (D) will let them. One wrong index quietly destroys the system's core invariant.
  The fix is `slots.find(s => s.startUtc === input.startUtc)!.endUtc` — or better, compute
  `addMinutes(input.startUtc, durationMinutes)` and don't depend on the list at all.
  Why didn't the test catch it? `bookingService.test.ts:11` books `09:00` — the one slot where
  `slots[0]` *is* the match. Happy-path fixtures aligned with the bug.
- **(F)** The one place `requiresConfirmation` matters. Note there is no route to *confirm* a
  pending booking — the state machine has an entrance and no exit.
- **(G)** Mutation of the shared array — the store is an implicit singleton owned by the context
  (`routes.ts:20`). Contrast with `cancelBooking` (pure, returns a copy): two persistence styles in
  one 63-line file.
