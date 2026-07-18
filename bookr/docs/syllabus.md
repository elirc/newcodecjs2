# Bookr — Study Syllabus

Ordered by dependency. Companions: `docs/traces/` (walkthroughs), `docs/reference.md` (patterns),
`docs/issues/` (your triage exercise — do NOT read `severity-list.md`).

Bookr's curriculum in one line: **time is a domain, concurrency is a discipline, and unwired
modules are lies.**

---

## Module 1 — Data modeling: entities of a scheduling product

**Read**: `src/domain/types.ts` (all), `src/data/seed.ts` (all), then the "Data modeling audit"
in `docs/reference.md`.

**Principle**: in scheduling, the schema *is* the product: what's an instant (`Booking.startUtc`),
what's a clock time (`AvailabilityRule.startTime`), and what's a duration (`durationMinutes`) are
three different types wearing the same two (`string`, `number`).

**Self-check**:
1. Which fields are instants, which are local clock times, and which are durations? Which type
   distinguishes them? (None.)
2. Why does `Booking` duplicate `hostUserId` when it's derivable through `eventTypeId`?
3. What can't you query because invitees aren't an entity?
4. Write the exclusion constraint that makes double-booking impossible at the DB layer, and the
   CHECK constraint that would catch an inverted booking.

## Module 2 — TypeScript in practice

**Read**: `src/domain/notificationJobs.ts:3-6` (the good union) →
`src/domain/bookingService.ts:4-6` + `src/domain/calendarGateway.ts` (interface seams — find the
mock's parameter mismatch at `calendarGateway.ts:17` and explain why it compiles) →
`src/server/routes.ts:6-14` (what the schema checks and what it merely types) →
`src/components/BookingFlow.tsx:47` (`String(null)`).
Then the TypeScript audit in `docs/reference.md`.

**Principle**: `z.string()` is not a semantic type. The three inputs that later throw or corrupt
(`startUtc`, `timezone`, `monthStartUtc`) all pass validation, because the schema encodes *shape*
and the domain needs *meaning*.

**Self-check**:
1. Why does `MockCalendarGateway` compile with a narrower method parameter? What syntax change
   makes TS reject it?
2. Design branded types `UtcInstant` and `ClockTime`. Which availability-engine bugs would they
   surface at compile time, and which not?
3. Where does the `z.infer`'d type of `bookingSchema` stop and hand-written types take over?

## Module 3 — Business logic: the availability engine and the booking write

**Read**: trace 05 (availability — do the Deep Dive slowly; the timezone finding is the repo's
centerpiece) → `src/domain/availabilityEngine.ts` line by line → trace 06 (create booking — try to
find the endUtc bug yourself before the Deep Dive names it) → trace 01 (cancel) → trace 03
(notifications).

**Principle**: enumerate invariants first, then audit. For bookr:

| Invariant | Enforced at |
|---|---|
| No overlapping confirmed/pending bookings | `bookingService.ts:23-37` (in-code only, single-process only) |
| Slots respect host working hours *in the host's timezone* | nowhere — `availabilityEngine.ts:86-88` hardcodes UTC |
| Booking length = event duration | nowhere — `bookingService.ts:47` copies `slots[0].endUtc` |
| Notice/future window | `availabilityEngine.ts:67-72` |
| Buffers respected | `availabilityEngine.ts:74-80` (queried type's buffers only) |
| Cancelled slots reopen | `availabilityEngine.ts:20` (implicit via status filter) |
| Booking triggers notifications/calendar sync | nowhere — planners and gateway unwired |

**Self-check**:
1. Maya (Los Angeles, rules 09:00–17:00) — at what UTC times does the engine actually offer her
   slots, and what local times are those in winter vs summer?
2. Book the 10:00 slot on a day starting at 09:00: write out the stored booking. Now run the next
   customer's request for 10:00 through `getAvailableSlots` — why does it succeed?
3. A date override `{ date: "2026-07-05" }` with no other fields — what does the engine do, and
   what did the author of that data probably intend?
4. Which status transitions are possible via code paths that exist? Draw the reachable subgraph of
   the `BookingStatus` machine. (`confirmed`/`pending` at creation; nothing else is reachable.)

## Module 4 — System design: seams, orphans, and the missing spine

**Read**: `src/server/routes.ts` (all) → trace 02 (idempotency) → re-read traces 01/03 noting the
"Entry point: None" lines → `codex.md`.

**Principle**: this repo is a lesson in *vertical integration*. Horizontally, every layer exists
(validation, locking, idempotency, jobs, gateway, webhook types); vertically, only one path is
actually connected end-to-end (POST booking → store). Judge a codebase by its connected paths, not
its module list.

What a senior would do, in order: (1) wire `planBookingCreatedJobs` into the booking critical
section (outbox); (2) replace the in-memory lock with the DB exclusion constraint and keep the lock
as a fast-path courtesy; (3) idempotency key in `bookingSchema`, reserved before work; (4) call the
gateway for busy blocks and event creation; (5) error taxonomy with status mapping.

**Under 10x load**: availability recomputes a full month per request with no caching; the lock is
irrelevant across instances; `store.bookings` is a global array scanned per request and shared by
all hosts (`routes.ts:31` — host A's bookings block host B).

**Self-check**:
1. List every module with zero production callers. (idempotency, calendarGateway, notificationJobs,
   cancelBooking.)
2. For each, state the exact line in `routes.ts`/`bookingService.ts` where it should have been called.
3. Which failure gets *worse* if you naively add the missing `planBookingCreatedJobs` call after
   `store.bookings.push` without a transaction? (Crash between push and plan → booked, never notified.)

## Module 5 — Testing

**Read**: all three test files; then re-read `bookingService.test.ts:11` and trace 06's note on
why the fixture masks the bug.

**Principle**: a passing suite proves the code does what the *fixtures* need, not what the domain
needs. Bookr's suite is small, clean, and blind to the two worst bugs (timezone, endUtc) because no
fixture crosses a timezone and the one booking test books the day's first slot.

**The 10 highest-value missing tests** (name-only):
1. Host in `America/Los_Angeles`: slots begin at 09:00 *Pacific* (currently fails — UTC bug).
2. Booking a slot that is not the first of the day stores `endUtc = start + duration` (currently fails).
3. A booking with inverted `start/end` blocks its slot — or better, can't be constructed (currently fails).
4. Date override with only `date` set does not create availability (currently fails; pins intent).
5. Lock contention path: concurrent in-flight `createBooking` on the same slot — one succeeds, one gets a *retryable* error (contention branch `slotLock.ts:8-9` currently untested).
6. `bookingRoute` plans confirmation/reminder/webhook jobs on success (currently fails — unwired).
7. Idempotent replay: same idempotency key twice → same booking id, one store entry (currently unimplementable — no key in schema).
8. `availabilityRoute` with garbage `monthStartUtc` returns a validation error, not `RangeError` (currently fails).
9. Availability with two hosts in the store: host B's bookings don't block host A (currently fails — global store scan).
10. Reminder not planned for a booking <24h out — the one *existing* behavior worth pinning that isn't (`notificationJobs.ts:19` branch, false side).

**Self-check**:
1. Which of the 10 are pure-domain tests vs route tests? Which need fake clocks? (Note every
   function already takes `nowUtc`/`nowMs` — the injection seams exist.)
2. What property-based test would have found the endUtc bug without anyone suspecting it?
   ("for all bookable slots s: booking s yields end − start = duration".)

## Module 6 — Supporting topics

- **Concurrency**: trace 06 Deep Dive (A)–(G); compare `slotLock` with planr's optimistic queue —
  pessimistic vs optimistic, and why a booking system picks pessimistic.
- **Auth**: deliberately thin (anonymous invitees). The real auth question: who may cancel?
  Model it. Note `CalendarIntegration` tokens sitting in plaintext (`types.ts:72-73`).
- **External integrations**: `CalendarGateway` as a port; what retry/timeout policy does
  `createEvent` need, and where does its failure leave the booking? (Booked-but-no-meeting-url —
  needs a repair job.)
- **Error handling**: four throw sites, zero taxonomy; map to statuses (Module 4 item 5).

---

## After the syllabus

1. Triage `docs/issues/*` into your own `docs/issues/NNN-my-triage.md` (severity + one-sentence
   reasoning per issue). Do not open `docs/severity-list.md`.
2. Submit for grading (PROMPT 2); log misses in `docs/mistakes.md`.
