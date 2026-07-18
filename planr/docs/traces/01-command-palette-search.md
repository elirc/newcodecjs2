# Flow: Command palette search

Entry point:        UI event — typing in the palette input → `src/components/CommandPalette.tsx:12-41` (rendered from `src/app/page.tsx:42-55`)
Auth/middleware:    None. Client-only; operates on whatever issues the page already holds.
Validation:         None. `query` is a raw string (`CommandPalette.tsx:24-25`). Nothing needs to be rejected here, but note there is no debounce or length guard — every keystroke re-filters the full list.
Business logic:     1. Parent owns `query` state (`page.tsx:16`) and passes it down.
                    2. `matches` = issues where `` `${identifier} ${title}`.toLowerCase() `` includes `query.toLowerCase()` (`CommandPalette.tsx:15-17`).
                    3. Render at most 8 matches (`CommandPalette.tsx:32`).
                    Invariant: results must come only from issues already scoped to the user's workspace — which holds here only because `page.tsx:13` seeds from a single-workspace fixture, not because anything enforces it.
DB queries:         None executed. The equivalent server-side query would be:
                    `SELECT * FROM issues WHERE workspace_id = $1 AND (identifier ILIKE '%' || $2 || '%' OR title ILIKE '%' || $2 || '%') LIMIT 8;`
Side effects:       None. Selecting a match calls `onOpenIssue`, which in `page.tsx:47-50` is a placeholder `alert()`.
Response:           n/a (rendered list). Empty query matches everything (every string includes `""`), so the palette shows the first 8 issues before you type.
Failure modes:      - `issues` empty → empty list, fine.
                    - Very large issue list → O(n) string build + filter per keystroke; no memoization (`matches` recomputed every render).
                    - No escaping issues since it's `includes`, not regex.
Why it's built this way: Substring match over `identifier + title` is the simplest thing that feels like Linear's palette. A senior would keep exactly this for a first pass but hoist the lowercased haystack out of the per-keystroke loop (or memoize), and make `onOpenIssue` real.
Focus-area notes:   - **TypeScript**: `CommandPaletteProps` (`CommandPalette.tsx:3-10`) is a clean example of a fully-typed component contract — compare with the `unknown`-typed payloads in flow 07.
                    - **System design**: search lives in the component, not the domain layer. `blockr` (sibling project) has a dedicated `searchIndex.ts`; planr does not. Ask: at what point does inline filtering stop being acceptable?
