# Flow: Search

Entry point:        None — `buildSearchDocuments` + `searchDocuments` (`src/domain/searchIndex.ts:18-49`) have no route; tests only.
Auth/middleware:    **None, and here it matters most.** `searchDocuments` filters by `workspaceId` only (`searchIndex.ts:36`). Page-level permissions (`permissions.ts`) are never consulted — search returns titles, scores, and body snippets of pages the caller may have no grant for. In getPageRoute the walls exist (`routes.ts:21`); search tunnels under them.
Validation:         Query is split on whitespace, empty terms dropped (`searchIndex.ts:34`); empty query → zero terms → all scores 0 → empty results (`searchIndex.ts:47`). Graceful.
Business logic:     1. Index build: skip archived pages (`searchIndex.ts:20` — the *one* place in the repo that remembers the soft-delete predicate), concatenate block texts (`searchIndex.ts:22-27`).
                    2. Text extraction per block type: `content.text`, `content.code`, or `richText[].text` (`searchIndex.ts:51-58`) — duck-typed against the untyped `content` bag.
                    3. Score = sum of raw substring occurrence counts across terms (`searchIndex.ts:38-39`).
                    4. Snippet = ±window around the first term's first occurrence (`searchIndex.ts:65-69`).
                    5. Filter score > 0, sort descending (`searchIndex.ts:47-48`).
DB queries:         The real version is `to_tsvector`/`to_tsquery` with a GIN index:
                    `SELECT page_id, ts_rank(...) FROM search_documents WHERE workspace_id = $1 AND tsv @@ plainto_tsquery($2) ORDER BY 2 DESC;`
                    — plus a permission join, which is the part this code forgot and SQL would make you say out loud.
Side effects:       None. Also no incremental indexing: `buildSearchDocuments` rebuilds the world; nothing ties it to edits (stale by construction — `updatedAt` is carried on the document, `searchIndex.ts:28`, and never used for freshness).
Response:           `SearchResult[]` — includes `snippet` of page body (`searchIndex.ts:44`): the permission leak isn't just existence, it's *content*.
Failure modes:      - Substring matching: query "art" scores on "start", "quartz" (`occurrences` splits on the raw term, `searchIndex.ts:60-63`) — no word boundaries, no stemming; multi-term queries are OR-ish (sum), so one common term dominates.
                    - Title matches score the same as body matches (`searchIndex.ts:38` concatenates them) — a page titled "Launch" ranks below a page whose body says "launch" three times.
                    - `snippet` built from `terms[0]` only (`searchIndex.ts:44`) — matched second term? snippet may show unrelated text.
                    - `document.body || document.title` (`searchIndex.ts:44`): a page with empty body snippets its *title*, duplicating what's already in `title`.
Why it's built this way: Term-frequency over concatenated text is the honest minimum for a demo, and pure build/query functions are the right shape (indexing is a projection of state — same "derived data" pattern as payr's metrics). The permission omission is the classic system-design failure of derived data: **every projection of protected data inherits its ACL, and every projection is a chance to forget that.**
Focus-area notes:   - **System design**: list the three moments you could enforce permissions (index build per-user? query-time join? post-filter results?) and the cost of each. Post-filtering with pagination is the trap (page of 10, 9 filtered out).
    - **TypeScript**: `extractBlockText` (`searchIndex.ts:51-58`) is runtime type-sniffing forced by `content: Record<string, unknown>` (`types.ts:57`). Design the discriminated-union `BlockContent` keyed by `BlockType` that deletes this function's guesswork — the best type-design exercise in blockr.
    - **Testing**: one happy-path test. Missing: the cross-permission leak (write it as a failing test first), archived exclusion (nearly free), substring false-positives (pin or fix).
