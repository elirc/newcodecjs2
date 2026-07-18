# Flow: Availability query

Entry point:        GET /api/availability?eventTypeId=…&monthStartUtc=…&timezone=… → `availabilityRoute` (`src/server/routes.ts:25-38`)
Auth/middleware:    None — acceptable (public booking pages are unauthenticated in Cal.com too), but there's also no rate limiting on what is the most expensive read in the app.
Validation:         None. `monthStartUtc` is fed to `Date.parse` unchecked (`routes.ts:34`): garbage → `NaN` → `new Date(NaN).toISOString()` **throws `RangeError`** before the engine even runs. `timezone` is unchecked: a non-IANA string makes `Intl.DateTimeFormat` throw per slot (`availabilityEngine.ts:91-98`). `eventTypeId` missing → `mustFind` throws a bare `Error` leaking the raw id (`routes.ts:59-63`). All three should be 400s; all three are unhandled throws.
Business logic:     1. Resolve event type → availability (`routes.ts:26-27`).
                    2. Range = `monthStartUtc` + 31 days hardcoded (`routes.ts:34`) — not a calendar month; for a 30-day month you get a day of the next month, and the loop bound is inclusive (`availabilityEngine.ts:45`) so it's really up to 32 days.
                    3. `getAvailableSlots` (`availabilityEngine.ts:16-34`): expand rules to candidate starts → build busy blocks from confirmed+pending bookings and external blocks, each widened by the event type's buffers → keep candidates inside the notice/future window → drop candidates overlapping any busy block.
                    Invariants: no slot may overlap a confirmed/pending booking (+buffers) — holds; slots must fall within the host's actual working hours — **does not hold across timezones**, see Deep Dive.
DB queries:         In-memory. Real equivalents:
                    `SELECT * FROM bookings WHERE host_user_id = $1 AND status IN ('confirmed','pending') AND start_utc < $range_end AND end_utc > $range_start;`
                    plus a call out to the calendar provider's free/busy API for `externalBusyBlocks` — which in this repo is a static array on the context (`routes.ts:21`); `CalendarGateway.listBusyBlocks` (`calendarGateway.ts:4-8`) exists to fetch it fresh and is never called.
Side effects:       None.
Response:           `AvailableSlot[]` with pre-formatted `label` strings (`availabilityEngine.ts:29`). Formatting server-side couples the API to `en-US` (`availabilityEngine.ts:91`).
Failure modes:      - Invalid inputs: three unhandled throw sites (above).
                    - Bookings *not* filtered by host/event type: `ctx.store.bookings` is passed whole (`routes.ts:31`). With one global store, host A's bookings block host B's availability. Works today only because the seed has a single host.
                    - Candidates on the first day earlier than `monthStartUtc` are still returned if they clear the notice window (`expandRulesToCandidateStarts` generates from each day's rule start, `availabilityEngine.ts:52-58`; nothing compares against `rangeStartUtc` itself).
Why it's built this way: The pipeline shape — generate candidates, then subtract constraints as composable filters (`availabilityEngine.ts:25-33`) — is the right architecture; each rule is one filter you can test alone. The bugs are all in the details of time, which is the lesson: calendar math is where "mostly right" is indistinguishable from wrong in code review and glaring in production.
Focus-area notes:   - **Business logic**: the buffer is applied by *widening busy blocks* (`availabilityEngine.ts:74-80`) rather than shrinking candidate slots — equivalent for one event type, and it neatly makes buffers apply to external calendar events too. But it uses the *queried* event type's buffers for all blocks; Cal.com applies the *booked* event's buffers as well. Draw both on a timeline.
    - **Data modeling**: `AvailabilityRule.startTime: string` "09:00" (`types.ts:30-31`) — stringly-typed clock times with no timezone attached; the `Availability.timezone` field that should anchor them is dead (see Deep Dive).
    - **Testing**: `availabilityEngine.test.ts` asserts one blocked slot; nothing pins timezone behavior, override defaults, or the DST boundary (there is no DST handling to pin).

## Deep Dive

```ts
// src/domain/availabilityEngine.ts:40-65 (abridged)
while (cursor <= end) {
  const date = cursor.toISOString().slice(0, 10);                           // (A)
  const override = request.availability.dateOverrides.find((item) => item.date === date);
  const dayRules = override
    ? override.unavailable ? []
      : [{ dayOfWeek: cursor.getUTCDay(),
           startTime: override.startTime ?? "09:00",                        // (B)
           endTime: override.endTime ?? "17:00" }]
    : request.availability.rules.filter((rule) => rule.dayOfWeek === cursor.getUTCDay()); // (C)

  for (const rule of dayRules) {
    let start = combineDateAndTimeUtc(date, rule.startTime);                // (D)
    const endOfRule = combineDateAndTimeUtc(date, rule.endTime);
    while (Date.parse(addMinutes(start, request.eventType.durationMinutes)) <= Date.parse(endOfRule)) {
      starts.push(start);                                                    // (E)
      start = addMinutes(start, request.eventType.durationMinutes);
    }
  }
  cursor.setUTCDate(cursor.getUTCDate() + 1);                                // (F)
}
```

- **(D) is the repo's most important line.** `combineDateAndTimeUtc` (`availabilityEngine.ts:86-88`)
  builds `` `${date}T${time}:00.000Z` `` — the trailing `Z` declares the rule time to be **UTC**.
  But the seed host works "09:00–17:00" in `America/Los_Angeles` (`seed.ts:7,16-21`), and
  `Availability.timezone` (`types.ts:47`) is **read by no code** (grep it). Result: Maya's slots
  render at 9am *UTC* = 2am Pacific. Every slot this engine has ever produced for a non-UTC host is
  wrong by the UTC offset — and because the offset changes at DST boundaries, even a "just shift it"
  fix has a second bug waiting. This is invisible in the tests because the tests never assert a
  local time.
- **(A)/(F)**: day iteration in UTC. Fine *given* (D)'s UTC assumption; the moment you fix (D) to
  interpret rules in host-local time, "which calendar date is it" also becomes timezone-dependent
  and (A) breaks too — days don't start at 00:00Z in Los Angeles. Fixing this properly means
  iterating host-local days. Understand this coupling before proposing the fix.
- **(B)**: an override that specifies only `date` (or only one of the times) silently invents a
  09:00–17:00 window — including on a day that has *no base rules at all*. `{ date: "2026-07-04",
  unavailable: true }` (seed) works, but `{ date: "2026-07-05" }` — plausibly meant as "block this
  day" by a caller who forgot the flag — *opens* a full workday on a Sunday. Defaults at (B) turn a
  missing field into availability, the dangerous direction.
- **(C)**: multiple rules per weekday are supported (split shifts) — a nice generality the override
  branch loses: overrides collapse to exactly one window.
- **(E)**: slot step = `durationMinutes`. A 30-min event yields :00/:30 starts. There is no
  independent "slot interval" knob (Cal.com has one); a 45-min event yields :00/:45/:30/... drifting
  starts across the window. Check the loop condition: `<=` on the end means a slot may *end exactly
  at* `endTime` — correct fencepost.

```ts
// src/domain/availabilityEngine.ts:18-23 — busy block construction
const busyBlocks = [
  ...request.bookings
    .filter((booking) => booking.status === "confirmed" || booking.status === "pending")  // (G)
    .map((booking) => ({ startUtc: booking.startUtc, endUtc: booking.endUtc, source: "bookr" as const })),
  ...request.externalBusyBlocks
].map((block) => applyBuffer(block, request.eventType));                                   // (H)
```

- **(G)**: `pending` blocks availability — the right call (a host with `requiresConfirmation` must
  not get double-booked while deciding). `cancelled`/`rescheduled` release the slot automatically.
  Remove `"pending"` and you reintroduce double-booking for confirmation-required event types.
- **(H)**: buffers applied uniformly to internal and external blocks. Note it's the *same* buffer
  both directions regardless of which event type owns the existing booking — a modeling shortcut
  that matters once a host has multiple event types with different buffers.
