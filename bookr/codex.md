# Bookr Engineering Conventions

These are the rules Bookr code is supposed to follow. Each one is checked against the code below. Paths are relative to `bookr/`.

- Store timestamps in UTC.
- Keep display timezone separate from persistence timezone.
- Re-run availability inside booking creation.
- Treat external calendar APIs as gateways behind interfaces.
- Use idempotent email and webhook jobs.
- Add tests for DST and double-booking before changing the availability engine.

## Where each convention stands in the code

| Convention | Status | Evidence |
| --- | --- | --- |
| UTC timestamps | Followed | `Booking.startUtc` and `Booking.endUtc` (`src/domain/types.ts:59-60`) store UTC times. The engine compares them with `Date.parse` (`src/domain/availabilityEngine.ts:36-38`). |
| Display tz separate from persistence | Display side followed, **host side broken** | Slot labels are formatted in the invitee's timezone (`availabilityEngine.ts:90-99`). The host's rules, however, are read as UTC. `combineDateAndTimeUtc` appends `Z` (`availabilityEngine.ts:86-88`), and the weekday comes from `getUTCDay()` (`availabilityEngine.ts:49-50`). `Availability.timezone` (`types.ts:47`) is never read. With the seed host in `America/Los_Angeles`, a "09:00" rule produces a slot at 2:00 AM Pacific. |
| Re-run availability inside booking | Followed | `createBooking` calls `getAvailableSlots` inside `lock.withSlotLock` and throws if the slot is gone (`src/domain/bookingService.ts:23-37`). |
| Calendar gateway interface | Declared, not wired | `CalendarGateway` and `MockCalendarGateway` are defined in `src/domain/calendarGateway.ts:3-20`. The routes never call a gateway. They read a static `ctx.externalBusyBlocks` (`src/server/routes.ts:32, 52`). |
| Idempotent email/webhook jobs | **Not yet** | `planBookingCreatedJobs` (`src/domain/notificationJobs.ts:8-31`) returns jobs that have no idempotency or dedupe key. `BookingIdempotencyStore` (`src/domain/idempotency.ts:8-33`) exists, but nothing uses it. |
| DST + double-booking tests | Half done | `src/domain/bookingService.test.ts` covers a second booking of the same slot. That test fails through revalidation, because the first booking is already in the store, not through the lock. No test mentions DST. |

Lock behavior: `InMemorySlotLock` (`src/domain/slotLock.ts:6-18`) works only inside one process and fails fast. A second caller for the same slot gets `"Slot is currently locked"` instead of waiting.

## Exercises

No install is needed. Modules that have only `import type` lines (`availabilityEngine.ts`, `notificationJobs.ts`, `slotLock.ts`, `idempotency.ts`, `calendarGateway.ts`, `data/seed.ts`) load in Node 22.6+ with `--experimental-strip-types`. `bookingService.ts` and `routes.ts` have extensionless value imports and need vitest or a bundler. Run the commands from `bookr/`.

1. **Honor the host timezone.**
   Goal: read `rule.startTime` and `rule.endTime` as wall-clock times in `availability.timezone`, convert them to UTC, and take the weekday from that zone as well.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {getAvailableSlots}=await import('./src/domain/availabilityEngine.ts');const {availability,eventType}=await import('./src/data/seed.ts');const s=getAvailableSlots({eventType,availability,bookings:[],externalBusyBlocks:[],rangeStartUtc:'2026-07-06T00:00:00.000Z',rangeEndUtc:'2026-07-06T23:59:59.000Z',inviteeTimezone:'America/Los_Angeles',nowUtc:'2026-07-04T16:00:00.000Z'});console.log(s[0].startUtc,s[0].label)"` prints `2026-07-06T09:00:00.000Z Mon, Jul 6, 2:00 AM` today. After your fix, the first slot is `2026-07-06T16:00:00.000Z` (9:00 AM PDT).

2. **Write the DST test first.**
   Goal: add a case to `src/domain/availabilityEngine.test.ts` for 2026-03-09, the Monday after the US switch to daylight time. The first slot must still be 9:00 AM Los Angeles time, which is `16:00Z` after the switch and `17:00Z` before it.
   **Check:** `grep -n "2026-03" src/domain/availabilityEngine.test.ts` prints your new case. Today it prints nothing.

3. **See the lock reject concurrent callers.**
   Goal: explain why the existing double-booking test never touches the lock. Then explain why a per-process `Set` stops protecting slots once there are two server instances. Name the database-level guard you would add instead, such as a unique or exclusion constraint on host and time range.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {InMemorySlotLock}=await import('./src/domain/slotLock.ts');const l=new InMemorySlotLock();const a=l.withSlotLock('e','s',()=>new Promise(r=>setTimeout(()=>r('a'),10)));const b=l.withSlotLock('e','s',async()=>'b');console.log((await Promise.allSettled([a,b])).map(x=>x.status))"` prints `[ 'fulfilled', 'rejected' ]`.

4. **Make notification jobs idempotent.**
   Goal: give every `NotificationJob` a deterministic `idempotencyKey`, for example `` `${type}:${bookingId}:${recipient ?? webhookId}` ``, so that a retried planner run enqueues no duplicate emails.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {planBookingCreatedJobs}=await import('./src/domain/notificationJobs.ts');const j=planBookingCreatedJobs({booking:{id:'b1',startUtc:'2026-07-10T17:00:00.000Z'},hostWebhookSubscriptions:[],nowUtc:'2026-07-04T16:00:00.000Z'});console.log(j.length,Object.keys(j[0]))"` prints `4 [ 'type', 'bookingId', 'recipient', 'runAtUtc' ]` today. After your change, the key list includes `idempotencyKey`, and two runs produce the same keys.

5. **Wire the gateway.**
   Goal: give `BookrContext` a `CalendarGateway`, and fetch busy blocks through it in both `availabilityRoute` and `bookingRoute`.
   **Check:** `grep -n "CalendarGateway\|externalBusyBlocks" src/server/routes.ts`. Today it shows only `externalBusyBlocks`. After your change, the static field is gone and `CalendarGateway` appears.
