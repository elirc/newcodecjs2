# Flow: Dashboard UI

Entry point:        Page render → `src/app/page.tsx:8-20` → `DashboardHome` (`src/components/DashboardHome.tsx:9-41`)
Auth/middleware:    None — the page imports seed data and computes metrics client-side, skipping `metricsRoute` and its `requirePermission` call entirely (`page.tsx:10-17` vs `routes.ts:65-71`).
Validation:         None; fixed date range `2026-01-01 .. 2026-07-01`, weekly granularity (`page.tsx:14`).
Business logic:     1. Filter 1,000 seeded payments by mode toggle (`page.tsx:13`; seed makes every 7th payment `live`, `seedGenerator.ts:13`).
                    2. `buildDashboardMetrics` — same function the server route uses (see trace 05 for the math).
                    3. Render four stat tiles + a bar chart (`DashboardHome.tsx:22-38`).
DB queries:         None. Server-side this is trace 05.
Side effects:       None.
Response:           n/a.
Failure modes:      - `formatMoney` hardcodes USD (`DashboardHome.tsx:52-54`) while `Payment.currency` is a real column — the UI would mislabel EUR cents as dollars. The seed is all-USD, hiding it.
                    - Bar heights are `grossVolume / 500` pixels with only a *minimum* clamp (`DashboardHome.tsx:33`) — a big week overflows the `h-56` container; no max scaling relative to the series.
                    - Mode toggle recomputes metrics via `useMemo` keyed on `mode` (`page.tsx:16`) — correct dependency array; worth noticing as the one memoization done right in these five projects.
Why it's built this way: Demo page. The useful part is the prop contract: `DashboardHome` takes `DashboardMetrics` (a domain type) and knows nothing about where it came from — the component would survive the switch to a real API unchanged.
Focus-area notes:   - **System design**: client imports `buildDashboardMetrics` directly (`page.tsx:5`) — the same shared-domain-code pattern as planr's filter engine and bookr's availability engine. Recurring workspace theme: shared logic is good, *client authority* over server-owned data is the trap.
    - **TypeScript**: `(["test", "live"] as const).map(...)` (`DashboardHome.tsx:15`) — `as const` narrowing to make the callback's `item` be `"test" | "live"` instead of `string`. Small but idiomatic; know why it's needed.
