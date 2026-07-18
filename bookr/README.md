# Bookr

Bookr is a Cal.com-inspired scheduling app focused on availability, timezone correctness, booking race conditions, calendar integrations, and notification workflows.

## Folder Map

- `src/domain/types.ts` - users, event types, availability, bookings, integrations, webhooks.
- `src/domain/availabilityEngine.ts` - converts host rules into safe invitee-facing slots.
- `src/domain/bookingService.ts` - transaction-shaped booking flow with slot revalidation.
- `src/domain/calendarGateway.ts` - provider boundary for external busy times and event creation.
- `src/server/routes.ts` - public booking and host dashboard API sketches.
- `src/components/BookingFlow.tsx` - public booking page state machine.
- `docs/senior-engineer-journal.md` - senior engineer onboarding notes.

