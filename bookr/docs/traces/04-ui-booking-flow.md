# Flow: UI booking flow

Entry point:        Page render → `src/app/page.tsx:9-39` → `BookingFlow` component (`src/components/BookingFlow.tsx:14-59`)
Auth/middleware:    None — correct for this product (invitees are anonymous).
Validation:         None on the form: `name` and `email` inputs have no `required`/`type="email"` (`BookingFlow.tsx:50-51`), and `String(data.get("name"))` turns an absent field into the literal string `"null"` (`BookingFlow.tsx:47`). The server schema (`routes.ts:10-11`) would catch empty name and bad email — but this UI never calls the server.
Business logic:     1. `slots` computed client-side via `getAvailableSlots` with `bookings: []`, hardcoded range `2026-07-06..12` and hardcoded `nowUtc` (`page.tsx:12-25`) — the UI shows availability that ignores every existing booking.
                    2. Timezone select re-renders labels via the `useMemo` dependency (`page.tsx:24`) — slot *times* don't change, only their display labels, which is correct: slots are UTC instants.
                    3. Selecting a slot reveals the form (`BookingFlow.tsx:41`); submit calls `onSubmit` → `alert` (`page.tsx:36`).
DB queries:         None. The real flow would `GET /availability` then `POST /bookings` (flows 05, 06).
Side effects:       `alert()` placeholder.
Response:           n/a.
Failure modes:      - Because `bookings: []` is hardcoded, a slot someone already booked still renders; the error the user would hit ("Slot is no longer available", `bookingService.ts:36`) is *guaranteed* rather than rare — except no request is made, so they hit nothing.
                    - Timezone list is four hardcoded options (`BookingFlow.tsx:22-25`); an invitee elsewhere can't express their timezone, and nothing validates it as an IANA name before it reaches `Intl.DateTimeFormat` (`availabilityEngine.ts:92`), which throws on garbage.
Why it's built this way: Demo wiring. The component's *props contract* is the good part — fully typed, all state lifted, no fetching inside the component (`BookingFlow.tsx:3-12`), so wiring it to real routes later is mechanical.
Focus-area notes:   - **TypeScript**: `FormData.get` returns `string | File | null`, so `String(...)` type-checks while producing `"null"` — an example of a *sound* type coerced into a wrong value. What's the honest way to narrow it?
    - **System design**: notice the UI computes availability by importing the same domain function the server uses (`page.tsx:6`). Shared-engine reuse (nice) vs client authority over server state (not nice) — where exactly is the line?
    - **Testing**: no component tests. Which single test would have caught the `"null"`-name coercion?
