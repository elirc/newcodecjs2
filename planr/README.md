# Planr

Planr is a Linear-inspired issue tracker focused on optimistic UI, saved filters, real-time sync, keyboard navigation, and workflow automation.

## Folder Map

- `src/domain/types.ts` - core tenant, team, issue, history, label, and sync types.
- `src/domain/filterEngine.ts` - shared filtering and sorting logic used by board and list views.
- `src/domain/syncEngine.ts` - optimistic mutation queue, rollback, and server acknowledgement model.
- `src/domain/workflowRules.ts` - tiny JSON rules engine for issue automation.
- `src/server/routes.ts` - API route sketches with validation boundaries.
- `src/components` - React components for the board, issue list, and command palette.
- `src/data/seed.ts` - realistic in-memory data for demos and tests.
- `docs/senior-engineer-journal.md` - onboarding journal and teaching notes.

## Suggested Reading Order

Read the domain types first, then the filter engine, then the sync engine. After that the UI components become much easier to reason about.

