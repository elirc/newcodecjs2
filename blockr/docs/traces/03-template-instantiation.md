# Flow: Template instantiation

Entry point:        None — `instantiateTemplate` (`src/domain/templates.ts:3-36`) has no route.
Auth/middleware:    None (would need read on the template and edit on the destination parent).
Validation:         None: nothing checks `templatePage.isTemplate` is actually true, or that `templateBlocks` all belong to `templatePage` (blocks from another page would be copied in happily).
Business logic:     1. New page id; copy template page with overridden identity fields — `parentPageId`, `createdBy`, `lastEditedBy/At`, `isTemplate: false`, `archivedAt: null` (`templates.ts:13-22`).
                    2. Pre-build an old-id → new-id map for **all** blocks first (`templates.ts:24-26`), *then* copy blocks remapping `id`, `pageId`, and `parentBlockId` (`templates.ts:28-33`).
                    Invariants: the copied subtree is isomorphic to the template's; no copied block references a template block. Both hold — the two-pass map-then-copy is exactly the right idiom (a single pass couldn't remap a parent that appears later in the array).
DB queries:         Would be one `INSERT INTO pages ...` plus a bulk `INSERT INTO blocks ... SELECT` with a translation table — or app-side exactly this code inside a transaction.
Side effects:       None; pure. Caller must persist both page and blocks — atomically, or a crash leaves a page with no blocks (or worse if blocks were written first, orphan blocks).
Response:           `{ page, blocks }`.
Failure modes:      - `...input.templatePage` copies **`sortOrder`** (`templates.ts:14` spread) — the new page lands at the template's sort position among its new siblings; two instantiations collide exactly. Also copies **`workspaceId`** — instantiating a template from a shared/global workspace into yours keeps the *template's* workspace id, silently planting a foreign-workspace page in your tree (tenancy leak via spread).
                    - A `parentBlockId` pointing outside the copied set becomes `null` (`templates.ts:32` `?? null`) — orphan promoted to root rather than dropped; reasonable, silent, untested.
                    - Ids embedded inside `content` (e.g. a link to another block/page) are not remapped — copied content points at the template's internals. Unfixable generically while `content` is `Record<string, unknown>`; the type erasure has a feature cost, not just a safety cost.
Why it's built this way: The spread-then-override copy is idiomatic and *almost* right; its failure mode is the classic one — spread copies every field you forgot to think about. New fields added to `Page` later (say, `lockedBy`) silently copy too. An explicit field list inverts the failure: forgetting a field breaks the compile, not the tenancy model.
Focus-area notes:   - **TypeScript**: spread-copy vs explicit construction — when a type gains a field, which one fails loudly? Rewrite the page copy explicitly and see what the compiler forces you to decide (`sortOrder`? `workspaceId`? — exactly the two bugs).
    - **Business logic**: the map-then-copy two-pass idiom (`templates.ts:24-33`) — explain in one sentence why one pass can't work.
    - **Testing**: no test file for this module at all. First test: instantiate a template with a nested block and assert the child's `parentBlockId` equals the *new* parent id.
