# Bookr — Pattern Reference

Patterns actually used (or conspicuously absent) in this repo, each anchored to real lines.
Read alongside `docs/traces/`.

---

## 1. Lock → revalidate → write (critical-section pattern)

- **What**: `createBooking` re-runs the availability check *inside* `withSlotLock`
  (`src/domain/bookingService.ts:23-37`).
- **Why**: closes the check-then-act (TOCTOU) window between "slot looked free" and "booking written".
- **Classic junior mistake**: validating before acquiring the lock — the check is then based on
  state that can change before the write. Second mistake: assuming an in-process lock
  (`slotLock.ts:4`) means anything once you run two server instances.
- **Exercise (business logic)**: list the three places a double-booking could still occur despite
  this pattern (cross-process, overlapping-start lock keys, the inverted-endUtc booking from trace 06).

## 2. Fail-fast mutex (try-lock, not wait)

- **What**: `InMemorySlotLock` throws on contention instead of queueing (`src/domain/slotLock.ts:8-9`),
  releases in `finally` (`slotLock.ts:15-17`).
- **Why**: for a hot slot, the loser would fail validation anyway; failing fast avoids holding requests.
- **Classic junior mistake**: forgetting the `finally` — a thrown action would leak the lock forever.
  Check that here it's handled.
- **Exercise (system design)**: what user experience does throw-on-contention produce for two
  simultaneous bookers of *different* fates (one valid, one not)? Would you queue instead?

## 3. Candidate-generate-then-filter pipeline

- **What**: `getAvailableSlots` generates all candidate starts, then applies window and busy-block
  filters as separate `.filter` stages (`src/domain/availabilityEngine.ts:25-33`).
- **Why**: each constraint is independently readable and testable; adding a constraint is one filter.
- **Classic junior mistake**: interleaving generation and constraints into one nested loop that
  nobody can modify safely.
- **Exercise (business logic)**: add (on paper) a "max 3 bookings per day" constraint — which stage,
  and what extra data does it need?

## 4. Buffers by widening busy blocks

- **What**: `applyBuffer` expands each busy block by the event type's before/after buffers
  (`availabilityEngine.ts:74-80`) instead of shrinking candidate slots.
- **Why**: one transformation covers internal *and* external busy sources.
- **Classic junior mistake**: applying buffers on only one side, or double-applying (both to slots
  and blocks).
- **Exercise (business logic)**: host has Event A (0 buffer) and Event B (30-min buffer). A booking
  of A exists. Which buffer applies when computing availability for B, per this code — and is that
  what the host expects? (`availabilityEngine.ts:23` — the *queried* type's.)

## 5. Stringly-typed time (ISO-UTC everywhere)

- **What**: all instants are ISO strings; comparisons via `Date.parse` (`availabilityEngine.ts:36-38`)
  or — riskily — direct string comparison (`notificationJobs.ts:19`).
- **Why**: serializable, human-readable, no library dependency.
- **Classic junior mistake**: trusting string comparison of ISO timestamps that didn't all come from
  `toISOString()`; and the bigger one — see the timezone entry below.
- **Exercise (TypeScript)**: sketch a branded type `type UtcInstant = string & { __brand: "utc" }`
  and mark which function signatures in `availabilityEngine.ts` would change. What bugs does it
  make unrepresentable, and which (DST, offsets) does it not touch?

## 6. The dead timezone field (data that should constrain code and doesn't)

- **What**: `Availability.timezone` (`src/domain/types.ts:47`) and `User.timezone` (`types.ts:7`)
  exist; `combineDateAndTimeUtc` hardcodes `Z` (`availabilityEngine.ts:86-88`), so rule times are
  UTC no matter what the data says.
- **Why it matters**: the single most damaging correctness issue in this repo (trace 05 Deep Dive) —
  and it's a *silent* one: types compile, tests pass, every non-UTC host gets wrong slots.
- **Exercise (data modeling)**: whose timezone governs what? Host's rules (host tz), invitee display
  (invitee tz), storage (UTC). Write the three-line contract and check each function against it.

## 7. Gateway interface + mock (ports and adapters)

- **What**: `CalendarGateway` interface (`src/domain/calendarGateway.ts:3-10`) with
  `MockCalendarGateway` (`calendarGateway.ts:12-20`); same pattern as `SlotLock`
  (`bookingService.ts:4-6`).
- **Why**: external providers (Google/Outlook) behind a seam; domain code never imports an SDK.
- **Conspicuously absent**: nothing *calls* the gateway — `externalBusyBlocks` is a static array on
  the context (`routes.ts:21`) and `createEvent` is never invoked, so `meetingUrl` is always null
  (`bookingService.ts:51`).
- **Classic junior mistake**: `MockCalendarGateway.createEvent` accepts `{ booking }` while the
  interface demands `{ integration; booking }` (`calendarGateway.ts:9` vs `:17`) — it compiles
  because method parameters are bivariant in TS classes. Know why, and why `strictFunctionTypes`
  doesn't save you for *methods*.
- **Exercise (TypeScript)**: rewrite the mock's method as a property arrow function and watch the
  compiler start caring.

## 8. Jobs as data (planner/executor split)

- **What**: `planBookingCreatedJobs` returns a `NotificationJob[]` union (`notificationJobs.ts:3-31`);
  no executor exists.
- **Why**: pure planners are trivially testable; execution can be queued, retried, batched.
- **Classic junior mistake**: planning jobs *after* the transaction commits in a separate step that
  can be skipped by a crash (here: never planned at all — `routes.ts:40-57` doesn't call it).
- **Exercise (system design)**: where exactly in `createBooking` should the jobs be produced so a
  crash can't separate booking from notifications? (Inside the same commit — the transactional
  outbox. Name the line.)

## 9. Idempotency store (response replay)

- **What**: `BookingIdempotencyStore` (`src/domain/idempotency.ts:8-33`) — TTL'd `(userId, key) → response` cache. Unwired.
- **Classic junior mistake**: get-miss → work → set, which two concurrent retries both pass; real
  idempotency reserves the key before the work.
- **Exercise (testing)**: with the `nowMs` seams (`idempotency.ts:11,21`), write the expiry test
  in your head. Then the concurrent-miss test — what does it need that the class doesn't offer?

## 10. Validation at the boundary — body yes, query no

- **What**: `bookingSchema` zod-parses POST bodies (`routes.ts:41`); `availabilityRoute` takes its
  query object on faith (`routes.ts:25`), throwing `RangeError` from date math on bad input
  (`routes.ts:34`).
- **Same asymmetry as planr** — bodies get schemas, query strings don't.
- **Exercise (TypeScript)**: write the zod schema for the availability query, including refining
  `monthStartUtc` to a parseable ISO date and `timezone` to an IANA name (hint:
  `Intl.supportedValuesOf("timeZone")`).

## 11. Error handling strategy — conspicuously absent

- **What**: bare `Error` throws at `routes.ts:61`, `bookingService.ts:36`, `slotLock.ts:9`. The
  strings are the only taxonomy — the booking test even asserts on message text
  (`bookingService.test.ts:35`).
- **Classic junior mistake**: clients string-matching error messages, which then can't be reworded.
- **Exercise (system design)**: map each throw to an HTTP status (404, 409, 423, 400) and name the
  error classes you'd introduce.

## 12. Test structure

- **What**: vitest colocated; seed fixtures reused (`availabilityEngine.test.ts:3`); one real
  concurrency-adjacent test (`bookingService.test.ts:8-36`).
- **What's not tested**: the timezone semantics (the biggest bug is invisible to the suite), the
  endUtc selection (fixture books the first slot of the day, masking trace 06's bug), override
  defaulting, the lock contention path, both orphan modules' integration.
- **Classic junior mistake**: fixtures that happen to align with the bug (booking 09:00, the one
  slot where `slots[0]` is correct).
- **Exercise (testing)**: change the test to book `10:00` and predict the failure before running it.

---

## TypeScript audit

Genuinely constraining:

| Site | Why it's real |
|------|---------------|
| `NotificationJob` union (`notificationJobs.ts:3-6`) | discriminated by `type`; executor switch would be compiler-checked |
| `SlotLock` / `CalendarGateway` interfaces (`bookingService.ts:4-6`, `calendarGateway.ts:3-10`) | dependency inversion seams; domain depends on abstractions |
| `bookingSchema` (`routes.ts:6-14`) | runtime boundary meets static type; `z.infer` shape flows into `createBooking` |
| `BookingStatus` union (`types.ts:50`) + filter (`availabilityEngine.ts:20`) | status handling is explicit; adding a status forces a decision at the filter |
| `mustFind<T extends { id: string }>` (`routes.ts:59-63`) | small honest generic |

Decorative or leaky:

| Site | The hole |
|------|----------|
| `startUtc: z.string()` (`routes.ts:8`) | "string" is not "parseable ISO instant"; NaN math downstream |
| `invitee.timezone: z.string()` (`routes.ts:12`) | not validated as IANA; `Intl` throws later |
| `AvailabilityRule.startTime/endTime: string` (`types.ts:30-31`) | clock-time strings with no tz anchor; the dead `Availability.timezone` field (`types.ts:47`) was supposed to be it |
| `MockCalendarGateway.createEvent` (`calendarGateway.ts:17`) | method bivariance lets the mock drop a required param |
| `String(data.get("name"))` (`BookingFlow.tsx:47`) | sound type, wrong value: null → "null" |
| ISO strings compared with `>` (`notificationJobs.ts:19`) | correctness rests on formatting convention, invisible to the type system |

## Data modeling audit

Implied relational schema (no real DB; entities in `src/domain/types.ts`, rows in `src/data/seed.ts`):

```
users(id PK, name, email, timezone, slug UNIQUE?)
event_types(id PK, user_id FK→users, title, slug, duration_minutes, description, color,
            location_type, min_notice_hours, max_future_days, buffer_before_minutes,
            buffer_after_minutes, requires_confirmation bool, availability_id FK→availabilities)
availabilities(id PK, user_id FK→users, name, timezone, rules jsonb, date_overrides jsonb)
bookings(id PK, event_type_id FK→event_types, host_user_id FK→users, invitee_name, invitee_email,
         invitee_timezone, start_utc timestamptz, end_utc timestamptz, status,
         cancellation_reason NULL, rescheduled_to_booking_id FK→bookings NULL,
         meeting_url NULL, notes NULL)
calendar_integrations(id PK, user_id FK, provider, access_token, refresh_token, expires_at,
                      calendar_ids_to_check text[])
webhooks(id PK, user_id FK, url, events text[], secret)
```

**Choices worth studying**

- `bookings.host_user_id` denormalized from `event_type.user_id` (`types.ts:55`): availability
  checks can filter bookings by host without a join — the right call — but nothing enforces
  consistency between the two paths (an eventType reassigned to another user strands old bookings).
- `rules`/`dateOverrides` embedded in `availabilities` (`types.ts:45-46`): read-always-together
  data, embedding is right; the cost is you can't index "who works Mondays".
- `rescheduledToBookingId` (`types.ts:63`): forward-only link, so "what was this booking rescheduled
  *from*" needs a reverse scan; no code sets it, and `status: "rescheduled"` is never assigned.
- `Booking` has **no `createdAt`** and no version/updated marker — no way to order bookings by
  creation, expire stale pending ones, or do optimistic concurrency.
- Tokens in plaintext columns (`types.ts:72-73`) — a real schema encrypts or vaults these.

**Missing constraints/indexes** (for the real DB this sketches)

- The big one: `EXCLUDE USING gist (host_user_id WITH =, tstzrange(start_utc,end_utc) WITH &&) WHERE (status IN ('confirmed','pending'))` — the DB-level double-booking guard; the whole lock dance in code is compensating for its absence.
- `CHECK (start_utc < end_utc)` — would have caught trace 06's inverted booking at write time.
- Unique: `users.slug`, `event_types(user_id, slug)`, `webhooks` none needed.
- Indexes: `bookings(host_user_id, start_utc)` for availability scans; `bookings(event_type_id)`.

**Easy vs painful queries under this model**

- Easy: all bookings for a host in a range; everything about one booking (fully embedded invitee).
- Painful: invitee's own booking list (invitee is not an entity — only name/email strings per
  booking, so "my bookings" is an email scan); cross-event-type buffer logic (buffers live on the
  event type, not the booking, so historical bookings change meaning if the event type is edited);
  reschedule chains (one-way links).
