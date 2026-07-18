# Flow: Bulk move to Done

Entry point:        UI event — "Move selected issues to Done" button in the palette → `src/components/CommandPalette.tsx:29-31` → `onBulkDone` → `src/app/page.tsx:51-54`
Auth/middleware:    None. `permissions.ts` defines an `issues.bulk_update` permission (`src/domain/permissions.ts:6`) precisely for this operation, and it is never consulted.
Validation:         None. Selected IDs come from checkbox state (`page.tsx:14,39`); stale IDs (issue deleted meanwhile) are silently ignored by the `map`.
Business logic:     1. `selectedIssueIds` accumulates via checkbox toggles (`page.tsx:39`).
                    2. On click: map over all issues, set `status: "done"` where selected (`page.tsx:52`).
                    3. Close the palette (`page.tsx:53`).
                    Invariants that should hold but don't: each status change should produce an `IssueHistory` record (the repo's own convention, `codex.md`: "Model user-visible changes as append-only IssueHistory records"); workflow rules should fire (a rule triggered on `status = done` will never see these transitions); `updatedAt` should be bumped — it isn't, so list-view sort by `updatedAt` (`page.tsx:37`) won't reflect the change.
DB queries:         None. Server-side this would be:
                    `UPDATE issues SET status = 'done', updated_at = now() WHERE id = ANY($1) AND workspace_id = $2;`
                    plus one `INSERT INTO issue_history ...` per row.
Side effects:       None — and that's the finding. Compare with flow 05 which writes history and evaluates rules for the *same logical operation* done one issue at a time.
Response:           n/a. Selection is *not* cleared after the operation (`selectedIssueIds` keeps the IDs), so a second click re-applies to the same set.
Failure modes:      - Partial failure is unrepresentable here (single `setState`), but the real bulk endpoint this sketches would need an answer: all-or-nothing transaction vs per-row results. Neither is modeled.
                    - No confirmation for a destructive-ish bulk action.
Why it's built this way: It's a demo wire-up. The teaching value is the *asymmetry*: the server path (flow 05) enforces validation → history → rules, and this client path enforces none of it. `codex.md` even warns "Do not hide authorization inside UI components; enforce it in server handlers" — the deeper lesson is that a client path that skips the server skips *everything*, not just auth.
Focus-area notes:   - **Business logic**: enumerate what a "move to done" must do in this domain (history, rules, updatedAt) and check each against `page.tsx:52`. All three are missing.
                    - **System design**: one write path per mutation. When the same mutation exists in two places (here and `routes.ts:30`), the invariants live in only one of them.
                    - **Testing**: nothing tests this flow; there are no component tests in the repo at all.
