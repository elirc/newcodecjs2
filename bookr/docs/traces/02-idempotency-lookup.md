# Flow: Idempotency lookup

Entry point:        None — `BookingIdempotencyStore` (`src/domain/idempotency.ts:8-33`) is instantiated nowhere; `bookingRoute` (`src/server/routes.ts:40-57`) accepts no idempotency key and never consults it. The `bookingSchema` (`routes.ts:6-14`) has no `idempotencyKey` field.
Auth/middleware:    n/a. Note the key design assumes an authenticated `userId` — which the booking flow doesn't have (invitees are anonymous). The store's own API contradicts the product it sits in.
Validation:         None; keys are arbitrary strings.
Business logic:     1. `get(userId, key, nowMs)`: look up `userId:key`; if expired (`expiresAtMs <= nowMs`) delete and return null; else return the cached response (`idempotency.ts:11-19`).
                    2. `set(...)`: store the response with a fixed 24h TTL (`idempotency.ts:21-28`).
                    Invariant it would provide if wired: same (user, key) within 24h → same response object, no duplicate booking.
DB queries:         Would be: `SELECT response FROM idempotency_records WHERE user_id = $1 AND key = $2 AND expires_at > now();` and an `INSERT ... ON CONFLICT (user_id, key) DO NOTHING;` — note the in-memory `Map.set` is *last-write-wins*, which is the opposite of what `ON CONFLICT DO NOTHING` gives you; two racing requests with the same key can both run the action and the second overwrites the first's cached response.
Side effects:       Lazy deletion of expired records on read (`idempotency.ts:14-17`). Records that are never re-read are never deleted — unbounded growth between reads.
Response:           `T | null`.
Failure modes:      - The classic idempotency race isn't handled: `get` (miss) → do work → `set`. Two concurrent identical requests both miss. A real implementation reserves the key *before* doing the work (insert-if-absent), storing a "in-flight" marker.
                    - TTL is hardcoded (`idempotency.ts:26`); no way to vary per operation.
Why it's built this way: Response-replay keyed by client token is the standard Stripe-style pattern, and the generic `<T>` is nice. It's scaffolding for a lesson the booking route never takes.
Focus-area notes:   - **System design**: this is check-then-act, the same race shape as `createBooking`'s lock/revalidate — except createBooking solves it and this doesn't. Compare `slotLock.ts:8-14` with `idempotency.ts:11-28` and articulate the difference.
    - **TypeScript**: `BookingIdempotencyStore<T>` — one generic parameter fixing the response type per store instance. What goes wrong if you use one store for two endpoints with different response types? (T becomes a union or you lie with a cast.)
    - **Testing**: no test file exists for this module. What's the minimal clock-injection test for expiry? (Note `nowMs` parameters — the seams are already there.)
