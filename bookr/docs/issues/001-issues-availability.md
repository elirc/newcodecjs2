# Issues — Availability engine (`src/domain/availabilityEngine.ts`, `src/server/routes.ts:25-38`)

Order is randomized. Triage each: assign a severity (blocker / major / minor / nit) and one
sentence of reasoning in your own `NNN-my-triage.md` before consulting the reviewer.

1. **Locale in slot labels** — `src/domain/availabilityEngine.ts:91` — labels are formatted with
   the hardcoded locale `"en-US"` for all invitees.
2. **Buffer source for busy blocks** — `src/domain/availabilityEngine.ts:23` — every busy block,
   including external ones and bookings of other event types, is widened by the buffers of the
   event type being queried.
3. **Rule time interpretation** — `src/domain/availabilityEngine.ts:86-88` — rule times like
   `"09:00"` are combined with the date using a `Z` suffix; `Availability.timezone`
   (`src/domain/types.ts:47`) is not read by any code.
4. **Range end arithmetic** — `src/server/routes.ts:34` — the query range is `monthStartUtc` plus
   a fixed 31 days, and the day loop bound at `src/domain/availabilityEngine.ts:45` is inclusive.
5. **Bookings not scoped to host** — `src/server/routes.ts:31` — the entire `ctx.store.bookings`
   array is passed to the engine without filtering by host or event type.
6. **Date override defaults** — `src/domain/availabilityEngine.ts:49` — an override with missing
   `startTime`/`endTime` uses `"09:00"`/`"17:00"`, including on dates whose weekday has no base
   rules.
7. **First-day slots before range start** — `src/domain/availabilityEngine.ts:52-58` — candidate
   starts earlier on the first day than `rangeStartUtc` are generated and are not compared against
   the range start.
8. **Unparsed month parameter** — `src/server/routes.ts:34` — a `monthStartUtc` value that
   `Date.parse` cannot read produces `NaN` and `toISOString()` throws `RangeError`.
9. **Timezone parameter handling** — `src/server/routes.ts:35` with
   `src/domain/availabilityEngine.ts:92` — the `timezone` query value is passed unchecked into
   `Intl.DateTimeFormat`, which throws on unrecognized names.
10. **Slot step tied to duration** — `src/domain/availabilityEngine.ts:55-57` — candidate starts
    advance by `durationMinutes`; there is no separate slot interval setting.
11. **Override window count** — `src/domain/availabilityEngine.ts:48-49` — a date override
    produces exactly one window for the day while base rules support multiple windows per weekday.
12. **Record lookup errors** — `src/server/routes.ts:59-63` — `mustFind` throws
    `Error("Missing record <id>")` for unknown ids with no distinction from other failure kinds.
13. **DST behavior** — `src/domain/availabilityEngine.ts:40-65` — slot generation performs no
    daylight-saving adjustment for either the host's or the invitee's timezone.
