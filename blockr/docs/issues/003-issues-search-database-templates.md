# Issues — Search, database views, templates (`src/domain/searchIndex.ts`, `src/domain/databaseView.ts`, `src/domain/templates.ts`, `src/data/seed.ts`)

Order is randomized. Triage each: assign a severity (blocker / major / minor / nit) and one
sentence of reasoning in your own `NNN-my-triage.md` before consulting the reviewer.

1. **Search and permissions** — `src/domain/searchIndex.ts:33-49` — results are filtered by
   workspace only; page permissions are not consulted and snippets include body text.
2. **Template workspace id** — `src/domain/templates.ts:13-22` — the page spread copies
   `workspaceId` from the template page with no destination override.
3. **Substring term matching** — `src/domain/searchIndex.ts:60-63` — occurrence counting splits on
   the raw term, so a query term matches inside longer words.
4. **Board group coverage** — `src/domain/databaseView.ts:24-27` — entries whose select value is
   missing or not among `options` appear in no group.
5. **Template sort order** — `src/domain/templates.ts:13-22` — the instantiated page keeps the
   template's `sortOrder` among its new siblings.
6. **Snippet term choice** — `src/domain/searchIndex.ts:44` — snippets are built from `terms[0]`
   even when the match came from another term.
7. **Filter type awareness** — `src/domain/databaseView.ts:12-15` — `is` compares with `===` on
   `unknown` and `contains` stringifies; `DatabaseProperty.type` is not consulted.
8. **Title weighting** — `src/domain/searchIndex.ts:38-39` — title and body text are concatenated
   before scoring, with no extra weight for title matches.
9. **Dangling seed reference** — `src/data/seed.ts:26` — `entries[0].pageId` is `"pg_task_1"`,
   which does not exist in `pages`.
10. **isTemplate input** — `src/domain/templates.ts:3-22` — nothing checks that the source page
    has `isTemplate: true` or that `templateBlocks` belong to it.
11. **Index freshness** — `src/domain/searchIndex.ts:18-31` — documents are rebuilt from scratch
    on each call and `updatedAt` is carried but never used.
12. **Content id remapping** — `src/domain/templates.ts:28-33` — ids inside `content` values are
    not remapped when blocks are copied.
13. **RichTextSpan usage** — `src/domain/types.ts:42-50` — the type is exported and no code
    references it; `searchIndex.ts:54-55` sniffs `richText` spans structurally instead.
14. **Empty body snippets** — `src/domain/searchIndex.ts:44` — pages with empty bodies build
    snippets from the title, duplicating the `title` field in the result.
15. **Orphan parent fallback in copies** — `src/domain/templates.ts:32` — a `parentBlockId`
    outside the copied set becomes `null`, promoting the block to top level.
