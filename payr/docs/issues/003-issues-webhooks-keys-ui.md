# Issues — Webhooks, API keys, UI (`src/domain/webhooks.ts`, `src/domain/apiKeys.ts`, `src/components`, `src/app`)

Order is randomized. Triage each: assign a severity (blocker / major / minor / nit) and one
sentence of reasoning in your own `NNN-my-triage.md` before consulting the reviewer.

1. **Hash comparison style** — `src/domain/apiKeys.ts:40` — API key hashes are compared with `===`
   while `src/domain/webhooks.ts:24` uses `timingSafeEqual` for signature comparison.
2. **Timestamp freshness** — `src/domain/webhooks.ts:16-25` — `verifyWebhookSignature` includes
   the timestamp in the MAC input but performs no check of the timestamp against the current time.
3. **Exhausted retries** — `src/domain/webhooks.ts:41,48` — after the delay table is exhausted,
   `nextRetryAt` becomes `null`, the same value a successful delivery produces.
4. **Key module callers** — `src/domain/apiKeys.ts:9-45` — `createApiKey`, `verifyApiKey`, and
   `revokeApiKey` have no callers outside tests, and no route exists for key management.
5. **Chart bar scaling** — `src/components/DashboardHome.tsx:33` — bar height is
   `grossVolume / 500` pixels with a minimum clamp only, inside a fixed-height container.
6. **lastUsedAt updates** — `src/domain/types.ts:31` — `ApiKey.lastUsedAt` is defined and no code
   writes to it.
7. **Wildcard match semantics** — `src/domain/webhooks.ts:29-31` — `payment.*` matches by string
   prefix, so it would also match multi-segment types like `payment.refund.created`.
8. **Currency display** — `src/components/DashboardHome.tsx:52-54` — `formatMoney` formats every
   value as USD regardless of payment currency.
9. **Attempt indexing and tsconfig** — `src/domain/webhooks.ts:41` with `tsconfig.json` — the
   delay lookup can index past the array and the compiler options do not include
   `noUncheckedIndexedAccess`.
10. **Response body storage** — `src/domain/webhooks.ts:46` — delivery responses are stored
    verbatim with no size limit.
11. **Key creation events** — `src/domain/types.ts:74` — `api_key.created` and `api_key.revoked`
    event types are declared and never emitted.
12. **Delivery worker** — `src/domain/webhooks.ts:27-50` — `shouldDeliver` and
    `scheduleNextDeliveryAttempt` have no callers outside tests; no code creates
    `WebhookDelivery` records.
13. **Client-side metrics path** — `src/app/page.tsx:10-17` — the dashboard imports seed data and
    `buildDashboardMetrics` directly, bypassing `metricsRoute` and its permission check.
14. **Subscription strings** — `src/domain/types.ts:86` — `WebhookEndpoint.events` is `string[]`
    while `Event.type` is a closed union.
15. **Prefix contents** — `src/domain/apiKeys.ts:24` — `keyPrefix` embeds the first eight
    characters of the secret in the stored record.
