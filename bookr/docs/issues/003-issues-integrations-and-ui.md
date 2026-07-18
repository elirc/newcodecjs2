# Issues — Integrations, notifications, UI (`src/domain/calendarGateway.ts`, `src/domain/notificationJobs.ts`, `src/domain/idempotency.ts`, `src/components`, `src/app`)

Order is randomized. Triage each: assign a severity (blocker / major / minor / nit) and one
sentence of reasoning in your own `NNN-my-triage.md` before consulting the reviewer.

1. **Reminder time comparison** — `src/domain/notificationJobs.ts:19` — `reminderAt > input.nowUtc`
   compares two ISO strings lexicographically.
2. **Mock method signature** — `src/domain/calendarGateway.ts:17` — `MockCalendarGateway.createEvent`
   accepts `{ booking }` where the interface (`calendarGateway.ts:9`) declares
   `{ integration; booking }`.
3. **Form field values** — `src/components/BookingFlow.tsx:47` — `String(data.get("name"))` and
   `String(data.get("email"))` produce the string `"null"` when the fields are absent.
4. **Confirmation jobs for pending bookings** — `src/domain/notificationJobs.ts:14-17` —
   confirmation emails are planned without reading `booking.status`.
5. **Webhook secret usage** — `src/domain/types.ts:83` — `Webhook.secret` is defined and no code
   signs or verifies deliveries with it.
6. **Static external busy blocks** — `src/server/routes.ts:21` — `externalBusyBlocks` is a fixed
   array on the context; `CalendarGateway.listBusyBlocks` (`src/domain/calendarGateway.ts:4-8`)
   has no callers.
7. **Expired record cleanup** — `src/domain/idempotency.ts:14-17` — expired idempotency records
   are deleted only when the same key is read again.
8. **Hardcoded page clock and range** — `src/app/page.tsx:19-22` — the page passes fixed
   `rangeStartUtc`, `rangeEndUtc`, and `nowUtc` values from July 2026.
9. **Client availability input** — `src/app/page.tsx:17` — the page computes slots with
   `bookings: []` regardless of existing bookings.
10. **Timezone options** — `src/components/BookingFlow.tsx:22-25` — the timezone selector offers
    four fixed options.
11. **Cancellation planner absence** — `src/domain/notificationJobs.ts:3-6` — the job union
    includes `booking.cancelled` and `booking.rescheduled` webhook events and only a
    `booking.created` planner exists.
12. **Form submission target** — `src/app/page.tsx:36` — `onSubmit` shows an `alert` and no request
    is constructed.
13. **Plaintext tokens in the model** — `src/domain/types.ts:72-73` — `accessToken` and
    `refreshToken` are plain string fields on `CalendarIntegration`.
14. **Fixed idempotency TTL** — `src/domain/idempotency.ts:26` — the 24-hour expiry is a literal
    inside `set` with no per-record override.
15. **Notes field round-trip** — `src/components/BookingFlow.tsx:47` with
    `src/server/routes.ts:6-14` — the form collects `notes` but `bookingSchema` has no `notes`
    field and `createBooking` sets `notes: null` (`src/domain/bookingService.ts:52`).
