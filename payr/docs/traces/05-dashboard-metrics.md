# Flow: Dashboard metrics

Entry point:        GET /api/metrics?from=…&to=…&granularity=…&mode=… → `metricsRoute` (`src/server/routes.ts:65-71`) → `buildDashboardMetrics` (`src/domain/analytics.ts:11-22`)
Auth/middleware:    `requirePermission(member, "payments.read")` (`routes.ts:66`) ✓.
Validation:         None on the query: `from`/`to` are raw strings compared lexicographically against `createdAt` (`analytics.ts:12`) — a non-ISO date silently matches nothing or everything; `granularity` is trusted by type only.
Business logic:     1. Scope by org + mode in the route (`routes.ts:68`) — tenancy correct.
                    2. Window filter, inclusive both ends (`analytics.ts:12`).
                    3. `succeeded` set = status in {succeeded, refunded, partially_refunded} (`analytics.ts:13`).
                    4. Aggregates + time series (`analytics.ts:15-21`).
                    Money invariants that SHOULD hold and don't — this is the heart of the flow, see Deep Dive: gross should count money moved, net should subtract refunds *by amount*, and neither should ever add two currencies.
DB queries:         Would be:
                    `SELECT date_trunc($granularity, created_at) AS bucket, SUM(amount), COUNT(*) FROM payments WHERE org_id = $1 AND mode = $2 AND status IN ('succeeded','refunded','partially_refunded') AND created_at BETWEEN $3 AND $4 GROUP BY 1 ORDER BY 1;`
                    Note what the SQL makes obvious that the code hides: there is no `GROUP BY currency`, and refund amounts would require joining a `refunds` table — which exists as a type (`types.ts:63-69`) and **is used by zero lines of code**.
Side effects:       None.
Response:           `DashboardMetrics` (`analytics.ts:3-9`).
Failure modes:      - Inclusive `<= to` boundary (`analytics.ts:12`): a payment at exactly midnight lands in two adjacent reporting windows if clients chain `to = next.from`. Half-open intervals `[from, to)` are the convention for a reason.
                    - String date comparison is safe only for normalized `toISOString()` values — same latent trap as bookr's `notificationJobs.ts:19`.
                    - Week bucketing (`analytics.ts:38-43`): Monday-start via `(getUTCDay() + 6) % 7`, and `setUTCDate` correctly underflows across month boundaries. This part is *right* — verify it with Jan 1 2026 (a Thursday) by hand to convince yourself.
Why it's built this way: Filter → subset → reduce is a clear pipeline, and bucketing to string keys then `Map`-accumulating (`analytics.ts:24-34`) is the standard in-memory GROUP BY. The failures are all *semantic*: the code computes plausible-looking numbers whose names don't mean what they say. Money code review is exactly this: audit names against math.
Focus-area notes:   - **Business logic (money)**: the deep dive below is the most important money lesson in the five projects.
    - **Data modeling**: `amount: number` in cents (`types.ts:50`) — integer cents is the right call (never float dollars); safe in JS for sums < 2^53. But `currency` sits beside it and nothing ever groups by it.
    - **Testing**: there is **no analytics test file**. The money math of a payments dashboard is the least-tested code in payr — rank that fact when you triage.

## Deep Dive

```ts
// src/domain/analytics.ts:11-22
export function buildDashboardMetrics(payments: Payment[], input: {...}): DashboardMetrics {
  const scoped = payments.filter((p) => p.createdAt >= input.from && p.createdAt <= input.to);      // (A)
  const succeeded = scoped.filter((p) =>
    p.status === "succeeded" || p.status === "refunded" || p.status === "partially_refunded");       // (B)

  return {
    grossVolume: succeeded.reduce((sum, p) => sum + p.amount, 0),                                    // (C)
    netVolume: succeeded.filter((p) => p.status === "succeeded").reduce((sum, p) => sum + p.amount, 0), // (D)
    successfulPayments: succeeded.length,                                                            // (E)
    newCustomers: new Set(scoped.map((p) => p.customerId).filter(Boolean)).size,                     // (F)
    series: buildSeries(succeeded, input.granularity)                                                // (G)
  };
}
```

- **(B)** The set is *charges that once succeeded* — including later-refunded ones. That's the right
  population for **gross** volume (money that moved in). Naming it `succeeded` primes the reader for
  the two mistakes that follow.
- **(C)** Gross volume: correct *population*, but sums `amount` across whatever currencies are
  present. `p.amount + q.amount` where p is USD-cents and q is JPY (zero-decimal!) is a category
  error the type system can't see (`amount: number`, `currency: string`, unrelated). The seed is
  100% USD (`seedGenerator.ts:16`), so nothing ever looks wrong. **Money rule: an amount without
  its currency is not a number you may add.**
- **(D)** Net volume: excludes `refunded` entirely (right for full refunds — net contribution 0)
  but also excludes `partially_refunded` at **full weight zero**, when its true net is
  `amount − refunded_portion > 0`. Meanwhile a `Refund` entity with an `amount` field exists
  (`types.ts:63-69`) precisely to compute this, and no code reads it. Net is *understated* by
  every partial refund's remainder. Note the two errors point different directions: gross counts
  refunded money as if kept (overstates), net throws away partially-kept money (understates). A
  dashboard whose errors *don't cancel* but *both look plausible* is the dangerous kind.
- **(E)** `successfulPayments` counts the gross population — a fully-refunded payment counts as
  "successful". Defensible metric, wrong name; the tile on the dashboard says "Successful payments"
  (`DashboardHome.tsx:25`) and an operator will read it as *kept* payments.
- **(F)** `newCustomers`: distinct non-null customer ids **seen in the window** — that's "active
  customers", not "new". A customer from 2024 who pays again today is "new" by this math. Computing
  actual new-ness needs each customer's *first-ever* payment date, which needs data outside the
  window — that's why this shortcut exists, and why it's wrong. Also note it's built from `scoped`,
  not `succeeded` — failed payments mint "new customers" here.
- **(G)** Series buckets only the gross population — consistent with (C), so the chart at least
  agrees with the gross tile. Check `bucketFor` (`analytics.ts:36-45`): month = `slice(0,7)`, day =
  `slice(0,10)` — string surgery on ISO dates, which works *because* everything is UTC ISO. The
  moment someone stores a local-offset timestamp, buckets silently shift.

**Exercise**: write the corrected formulas assuming a `refunds: Refund[]` argument —
gross (unchanged), refunds total, net = gross − refunds, all `GROUP BY currency`. Then decide what
`successfulPayments` should count and rename it.
