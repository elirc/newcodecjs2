# Junior SaaS Clone Learning Workspace

This workspace contains five separate learning codebases generated from the pasted SaaS clone specs.

Each project is intentionally scaffolded as a production-shaped TypeScript/React/Node app, but it is not wired for installation or deployment. The goal is reading, tracing, and modifying the architecture.

## Projects

- `planr` - Linear-style issue tracker
- `bookr` - Cal.com-style scheduling app
- `payr` - Stripe-dashboard-style analytics and payments admin
- `blockr` - Notion-style page and block editor
- `helpkit` - Intercom-style support inbox and chat widget

## How To Study

Start with each project's `docs/senior-engineer-journal.md`, then read:

1. `src/domain/types.ts` for the nouns.
2. `src/domain/*` for the important business rules.
3. `src/server/routes.ts` for API boundaries.
4. `src/components/*` for how UI state connects to domain behavior.

Then open the project's `codex.md`. It lists the project's engineering conventions, shows where the code follows or misses each one (with file:line evidence), and gives exercises with checks you can run in plain Node 22.6+ (`--experimental-strip-types`) without installing anything.

## Enterprise Readiness Pass

Each project now includes production-shaped supporting modules and focused tests:

- Policy and tenant guards.
- Audit or lifecycle records.
- Idempotency, locking, retry, or rate-limit examples where relevant.
- Search, cursor pagination, webhook signing, SLA, and widget-auth examples.
- `vitest` test scripts and domain-level tests for the riskiest logic.

These projects still do not need to run or install dependencies to be useful. Treat the tests as executable documentation for how the important business rules should behave.
