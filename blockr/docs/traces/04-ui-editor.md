# Flow: UI editor (sidebar + page editor)

Entry point:        Page render → `src/app/page.tsx:10-35` → `SidebarTree` + `PageEditor`
Auth/middleware:    None — client state from seed; `getPageRoute`'s permission check is bypassed entirely (the page never calls it).
Validation:         None.
Business logic:     1. Sidebar: `buildPageTree` memoized on `pages` (`page.tsx:14`), recursive render with depth indent (`SidebarTree.tsx:19-37`).
                    2. Active page blocks: `blocks.filter(pageId && parentBlockId === null)` (`page.tsx:16`) — top level only, **in array order, not `sortOrder` order**, and nested blocks are never rendered anywhere.
                    3. Title edits: controlled input → `onUpdateTitle` → map-replace (`page.tsx:24`, `PageEditor.tsx:14-18`). Works.
                    4. Todo checkbox: controlled → `onUpdateBlock` (`PageEditor.tsx:37-41`). Works.
                    5. Block text: `defaultValue` with **no onChange** (`PageEditor.tsx:42,46`) — uncontrolled; typed text lives only in the DOM and is lost on any re-render that remounts, and never reaches state at all.
                    6. `+` button (`PageEditor.tsx:24`) → `onSlashCommand(block.id, "text")` → `page.tsx:26-31` **ignores `afterBlockId`** and appends with `sortOrder: current.length * 1000 + 1000` — computed from the *global* block count across all pages, not the page's siblings.
DB queries:         None; the server routes exist (`routes.ts`) and are never called.
Side effects:       None.
Response:           n/a.
Failure modes:      - Editing block text then toggling any checkbox: the text edit was never in state, so nothing persists it — a data-loss UX bug invisible in a quick demo click-through.
                    - Insert two blocks on page A, then one on page B: B's new block gets a `sortOrder` inflated by A's count — harmless today *only because* top-level rendering ignores `sortOrder` anyway (two bugs cancelling).
                    - `activePage` falls back to `pages[0]` (`page.tsx:15`) — deleting/archiving the active page silently teleports the user.
                    - `lastEditedBy`/`lastEditedAt` are never updated by any edit (`types.ts:18-19` — write-once metadata).
Why it's built this way: Demo wiring, but the *component contracts* are right: `PageEditor` and `SidebarTree` are pure props-in callbacks-out (`PageEditor.tsx:3-9`, `SidebarTree.tsx:4-8`). The bugs live in the wiring layer (`page.tsx`) and the one component that mixes controlled and uncontrolled inputs.
Focus-area notes:   - **TypeScript**: `onSlashCommand(afterBlockId, type)` — both `string`s, and the implementation ignores the first. A signature can promise parameters and the compiler can't notice you dropped one. What test could?
    - **System design**: two insertion code paths exist (this one and `createBlockRoute`, `routes.ts:33-49`) with different sortOrder strategies (`length*1000` vs midpoint). Same workspace-wide theme as planr's three write paths: every duplicated mutation path is an invariant leak.
    - **Business logic**: find both places that must sort by `sortOrder` and don't (`page.tsx:16`, and roots in `buildTree` — see trace 07). Controlled vs uncontrolled inputs: name the React rule `PageEditor.tsx:42` breaks.
