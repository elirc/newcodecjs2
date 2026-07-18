# Payr

Payr is a Stripe-dashboard-inspired admin product for mock payments. It focuses on data-dense UI, RBAC, audit logs, API keys, idempotency, cursor pagination, and webhook delivery logs.

## Folder Map

- `src/domain/types.ts` - organizations, members, payments, keys, events, webhooks.
- `src/domain/rbac.ts` - role permissions used by API and UI.
- `src/domain/idempotency.ts` - 24-hour response replay model.
- `src/domain/analytics.ts` - metrics and time-series aggregation.
- `src/server/routes.ts` - payment, refund, key, webhook, and dashboard route sketches.
- `src/components/DashboardHome.tsx` - dense metrics UI.
- `src/data/seedGenerator.ts` - realistic payment generator.
- `docs/senior-engineer-journal.md` - onboarding and architecture notes.

