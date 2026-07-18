# Planr — Flow Index

Every meaningful request/event path in this codebase. Planr has no running HTTP server or database:
`src/server/routes.ts` exports handler functions that a router would call, and the "database" is the
in-memory arrays in `PlanrStore` (`src/server/routes.ts:17-21`). Client-side flows are included
because in this repo they carry real business logic (the sync engine is effectively the websocket
event handler).

> `drizzle-orm` is declared in `package.json` but never imported. Every "DB query" in the traces
> shows the SQL the in-memory array operation is standing in for.

## All flows

| NN | Flow | Kind | Tier | One-liner |
|----|------|------|------|-----------|
| 01 | [Command palette search](01-command-palette-search.md) | UI event | 1 | Case-insensitive substring match over identifier + title, top 8 results |
| 02 | [Board card move](02-board-card-move.md) | UI event | 1 | Click a card → recompute `sortOrder` via fractional midpoint, patch local state |
| 03 | [Bulk move to Done](03-bulk-done.md) | UI event | 1 | Command palette action: set `status: "done"` on all selected issues, client-side only |
| 04 | [List issues](04-list-issues.md) | GET handler | 2 | Workspace-scoped list with filter + sort parsed from raw query strings |
| 05 | [Patch issue](05-patch-issue.md) | PATCH handler | 2 | Validate patch → mutate issue → append history → run workflow rules |
| 06 | [Optimistic mutation lifecycle](06-optimistic-mutation.md) | Client sync | 2 | Queue patch, apply optimistically, then ack or rollback |
| 07 | [Workspace event merge](07-workspace-event-merge.md) | WS event handler | 2 | Merge a server `issue.updated` event into local state unless a pending local op conflicts |

## Suggested reading order (simplest → hardest)

1. **01 command palette search** — pure filter over an array; warm-up.
2. **02 board card move** — introduces `midpoint` fractional ordering, the repo's cleverest small idea.
3. **03 bulk done** — shows how the UI mutates state *without* the server handler; compare with 05 later.
4. **04 list issues** — first server boundary: tenancy scoping and (missing) input validation.
5. **05 patch issue** — the core write path: validation, history, workflow rules, and where they diverge.
6. **06 optimistic mutation** — client-side concurrency model: queue, ack, rollback.
7. **07 workspace event merge** — hardest: conflict detection between remote events and pending local ops.

## Tier rationale

- **04 (Tier 2)**: auth boundary (workspace scoping) plus a *particularly bad* TypeScript example —
  two raw `JSON.parse` calls whose `any` results flow straight into typed domain functions.
- **05 (Tier 2)**: multi-step business logic with invariants (history must mirror every change;
  workflow effects must be recorded); several invariants are silently broken.
- **06 & 07 (Tier 2)**: concurrency. This is the only place in the repo that models races at all,
  and the conflict policy has real gaps worth studying line-by-line.
- **01–03 (Tier 1)**: single-step UI logic; useful mostly as contrast (03 shows the client
  bypassing every server-side invariant that 05 tries to enforce).
