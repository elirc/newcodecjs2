# Flow: Notification job planning

Entry point:        None in live code — `planBookingCreatedJobs` (`src/domain/notificationJobs.ts:8-31`) is called only by its test. `bookingRoute` returns the booking (`src/server/routes.ts:46-56`) without planning any jobs, so in the current system **no email or webhook would ever be sent** for a created booking.
Auth/middleware:    n/a.
Validation:         None; trusts the booking object.
Business logic:     1. Compute `reminderAt` = booking start − 24h (`notificationJobs.ts:13`).
                    2. Always plan two confirmation emails (host + invitee), `runAtUtc = now` (`notificationJobs.ts:14-17`).
                    3. If the reminder time is still in the future, plan two reminder emails (`notificationJobs.ts:19-22`) — bookings <24h out get no reminder, by design.
                    4. For each host webhook subscribed to `booking.created`, plan a delivery job (`notificationJobs.ts:24-28`).
                    Invariant: jobs are *data* with a `runAtUtc`; nothing here sends anything — an executor is assumed and absent.
DB queries:         Would be one `INSERT INTO jobs (type, booking_id, recipient/webhook_id, run_at) VALUES ...` per job, ideally in the same transaction as the booking insert (the "transactional outbox" pattern — worth looking up; this function is the outbox-row builder for it).
Side effects:       None (pure). The side effects happen when a worker executes the jobs — no worker exists.
Response:           `NotificationJob[]`.
Failure modes:      - `reminderAt > input.nowUtc` (`notificationJobs.ts:19`) compares ISO strings lexicographically. Safe **only** because both strings come from `toISOString()` (fixed length, UTC, zero-padded). Pass a `+02:00`-offset timestamp and the comparison silently breaks — the invariant lives in a formatting convention, not the type.
                    - Confirmation jobs are planned regardless of `booking.status` — a `pending` booking (host hasn't confirmed, `bookingService.ts:48`) would get a "confirmation" email. The type union has no `email.booking_pending_review`.
                    - `Webhook.secret` (`types.ts:83`) is never used — no signing of deliveries (compare payr's `webhooks.ts`, which implements HMAC signing; the pattern exists one project over).
Why it's built this way: Jobs-as-data + pure planner is genuinely good design: trivially testable (see `notificationJobs.test.ts`), and the executor can be swapped. The gap is integration — the planner needs to be called inside the booking commit, and isn't.
Focus-area notes:   - **TypeScript**: `NotificationJob` (`notificationJobs.ts:3-6`) is the repo's best discriminated union — three variants with different payload fields, discriminated by `type`. Exercise: write the executor's `switch` and confirm the compiler forces you to handle all three.
    - **Business logic**: enumerate the booking lifecycle events (`created`, `cancelled`, `rescheduled` — `types.ts:82`) and check which have planners. One of three.
    - **Testing**: the existing test asserts job *types* are present (`notificationJobs.test.ts:26-28`) but not counts, recipients, or `runAtUtc` values — a passing test that would survive planning the reminder at the wrong time.
