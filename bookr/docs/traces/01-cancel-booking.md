# Flow: Cancel booking

Entry point:        None — `cancelBooking` (`src/domain/bookingService.ts:60-62`) has no callers. There is no cancel route in `src/server/routes.ts`.
Auth/middleware:    n/a (would need one: only the host or the invitee should cancel — no identity model exists to express that).
Validation:         None. `reason` is any string; a booking already `cancelled` can be "cancelled" again with a new reason (idempotent-ish by accident, but the old reason is overwritten).
Business logic:     Returns `{ ...booking, status: "cancelled", cancellationReason: reason }` — a pure copy. Nothing writes it back to `BookingStore`, so even a hypothetical caller must remember to persist.
DB queries:         Would be: `UPDATE bookings SET status = 'cancelled', cancellation_reason = $1 WHERE id = $2;`
Side effects:       None — and three are missing by the repo's own design: no `webhook.delivery` job for `booking.cancelled` (the event type exists at `src/domain/types.ts:82` and `notificationJobs.ts:6`), no cancellation email, no calendar event deletion via `CalendarGateway`.
Response:           The new `Booking` object.
Failure modes:      No validation of current status: a `rescheduled` or already-`cancelled` booking transitions silently. A status state machine (which transitions are legal) is implied by `BookingStatus` (`types.ts:50`) and enforced nowhere.
Why it's built this way: Pure function + caller persists is a fine pattern (compare planr's syncEngine). The problem is the missing caller: cancellation is half a feature. A senior would either wire it or delete it — shipped dead code invites callers who assume the side effects happen.
Focus-area notes:   - **Business logic**: write the legal status-transition table for `BookingStatus`. Which transitions does the type allow that the domain should forbid? (e.g. `cancelled → confirmed`.)
    - **System design**: freeing a slot is implicit — availability filters on status (`availabilityEngine.ts:20`), so cancelling *automatically* reopens the slot. Elegant or fragile? (Both: no cache to invalidate, but also nothing prevents the reminder job from still firing for a cancelled booking.)
