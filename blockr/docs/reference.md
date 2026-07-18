# Blockr — Pattern Reference

Patterns actually used (or conspicuously absent), anchored to real lines. Read with `docs/traces/`.

---

## 1. Flat rows → tree projection

- **What**: blocks and pages store a `parentId` pointer; `buildTree` projects the flat list into
  `TreeNode`s (`src/domain/blockTree.ts:32-55`), generic over the id accessors (`blockTree.ts:8-14`).
- **Why**: flat rows are what a DB gives you; trees are what UIs want. One generic projection for
  two entity types is good reuse.
- **Classic junior mistake(s)**: forgetting that projection *order* is part of correctness —
  children sorted, roots not (`blockTree.ts:49-54`); and letting orphans vanish via `?.`
  (`blockTree.ts:45`) instead of deciding (drop loudly? promote to root? error?).
- **Exercise (system design)**: what does `buildTree` do with a cycle in the input? (Both nodes
  land in `nodes`, neither is a root, both silently disappear.) Decide what it *should* do.

## 2. Fractional (midpoint) ordering

- **What**: `midpoint` (`blockTree.ts:16-21`), used by `createBlockRoute` (`routes.ts:45`).
  Identical code to planr's `syncEngine.ts:67-72`.
- **Why**: O(1) writes per reorder.
- **Classic junior mistake**: violating the premises — neighbors must come from a sorted list
  (`routes.ts:35` doesn't sort — trace 07), ties must be handled, gaps rebalanced. Blockr violates
  all three.
- **Exercise (business logic)**: write midpoint's contract as three preconditions; find the line
  where each is assumed.

## 3. ACL with ancestor inheritance

- **What**: sparse `Permission` grants resolved by walking up the page tree, nearest grant wins
  (`src/domain/permissions.ts:22-47`); ordered levels compared by rank (`permissions.ts:3-8,19`).
- **Why**: the Notion model — most pages inherit; grants are exceptions.
- **Classic junior mistakes**: `find` = first-match-wins when multiple grants hit the same page
  (should be max-rank — trace 06 (C)); checking on reads but not writes (`routes.ts:21` vs
  `routes.ts:33,51`); no cycle/depth guard on the walk.
- **Exercise (business logic)**: user has `can_view` grant on a child; their workspace has
  `can_edit` on the parent. What can they do on the child, and which line decides it?

## 4. Rank-ordered permission levels vs capability sets

- **What**: blockr ranks levels (`permissions.ts:3-8`); planr/payr enumerate capability sets per
  role. Both patterns in one workspace.
- **Why each exists**: ranks fit "levels subsume" (view < comment < edit); sets fit orthogonal
  capabilities (billing vs webhooks).
- **Classic junior mistake**: forcing orthogonal capabilities into a rank ladder ("admin > developer"
  breaks when developer needs something admin lacks).
- **Exercise (data modeling)**: add a "can_share" ability to blockr. Rank or flag? Justify.

## 5. Soft delete by timestamp

- **What**: `archivedAt: string | null` (`types.ts:21`); cascade archive (`pageLifecycle.ts:3-7`).
- **Why**: recoverability; trash UX.
- **Classic junior mistake**: every read path must re-apply the predicate, and most forget —
  search remembers (`searchIndex.ts:20`); `getPageRoute`, the permission walk, `movePageRoute`,
  and the UI all forget (traces 02/06/08).
- **Exercise (system design)**: name two designs that centralize the predicate so callers *can't*
  forget (view/query-builder default scope; separate live/trash tables).

## 6. Cycle guard on graph mutation

- **What**: `wouldCreatePageCycle` ancestor walk (`blockTree.ts:23-30`) guarding `movePageRoute`.
- **Why**: parent-pointer trees permit cycles unless writes refuse them.
- **Classic junior mistakes**: the guard itself loops forever on already-cyclic data (no visited
  set); check-then-act is racy under concurrency (two crossing moves both pass).
- **Exercise (concurrency)**: describe the interleaving that creates a cycle despite the guard,
  and the storage-level fix.

## 7. Untyped content bag

- **What**: `Block.content: Record<string, unknown>` (`types.ts:57`) despite a 15-variant
  `BlockType` union (`types.ts:25-40`); consumers duck-type (`searchIndex.ts:51-58`,
  `PageEditor.tsx:39-46`).
- **Why it exists**: schema flexibility for 15 block shapes without writing 15 types.
- **Classic junior mistake**: believing the flexibility is free — every consumer re-invents
  runtime sniffing, and features like id-remapping inside content (trace 03) become impossible.
- **Exercise (TypeScript)**: design `BlockContent` as a discriminated union keyed by `type`, with
  `Block<T extends BlockType>` tying them. Which four call sites simplify?

## 8. Two-pass id remapping (deep copy)

- **What**: `instantiateTemplate` builds the full old→new id map before copying blocks
  (`templates.ts:24-33`).
- **Why**: one pass can't remap forward references.
- **Classic junior mistake**: spread-copying the source object and forgetting which fields carry
  identity/tenancy (`workspaceId`, `sortOrder` both leak here — trace 03).
- **Exercise (TypeScript)**: explicit-field construction vs spread — which fails loudly when
  `Page` gains a field?

## 9. Search as a projection — conspicuously missing its ACL

- **What**: docs built from pages+blocks (`searchIndex.ts:18-31`), queried per workspace with no
  permission input (`searchIndex.ts:33-49`).
- **Classic junior mistake**: derived data (indexes, caches, exports, analytics) silently escaping
  the source data's access control.
- **Exercise (system design)**: trace 05's three enforcement points; pick one and defend it.

## 10. Validation at the boundary

- **What**: `createBlockSchema` shapes the body (`routes.ts:6-12`) then a cast un-shapes the most
  important field (`routes.ts:43`); referential checks (pageId, parentBlockId same-page) absent;
  the other two routes take raw typed inputs.
- **Classic junior mistake**: schema-validating *presence* while casting away *meaning* —
  `z.string()` + `as Block["type"]` is strictly worse than `z.enum`, because it looks validated.
- **Exercise (TypeScript)**: replace the cast with `z.enum` deriving from a single `BLOCK_TYPES`
  const array that also feeds the `BlockType` type — one source of truth.

## 11. Error handling strategy — conspicuously absent

- **What**: bare `Error("Forbidden")`, `Error("Page not found")` (unreachable — trace 06),
  `Error("Cannot move…")`. No taxonomy, no status mapping; workspace-wide theme.
- **Exercise (system design)**: define the 403-vs-404 policy for this product and make
  `getPageRoute` implement it *on purpose*.

## 12. Test structure

- **What**: five test files, one or two happy paths each, seed as fixture. Every tested function is
  pure; both routes with real risk (`createBlockRoute`, `movePageRoute`) untested; `templates.ts`
  untested.
- **Classic junior mistake**: testing the true branch of a guard and never the false branch
  (`blockTree.test.ts:12-14` — cycle rejected; legal move never verified).
- **Exercise (testing)**: which single missing test would have caught the unsorted-siblings bug?
  Write its name and its three fixture blocks.

---

## TypeScript audit

Genuinely constraining:

| Site | Why it's real |
|------|---------------|
| `BlockType` union (`types.ts:25-40`) | closed set of block kinds; renderers can switch exhaustively (when not undermined by the cast below) |
| `rank` object + `Permission["level"]` (`permissions.ts:3-8,16`) | adding a level forces a rank entry; `required` is union-typed |
| `TreeNode<T>` generic (`blockTree.ts:3-6`) | one tree shape for pages and blocks; UI consumes it typed (`SidebarTree.tsx:5`) |
| `instantiateTemplate` return `{ page; blocks }` (`templates.ts:9`) | forces callers to handle both halves of the copy |
| `createBlockSchema` presence checks (`routes.ts:6-12`) | absent fields do fail loudly |

Decorative or leaky:

| Site | The hole |
|------|----------|
| `type: z.string()` + `as Block["type"]` (`routes.ts:9,43`) | any string becomes a BlockType; the union is a suggestion |
| `Block.content: Record<string, unknown>` (`types.ts:57`) | 15 block kinds, zero content contracts; every consumer sniffs (`searchIndex.ts:51-58`, `PageEditor.tsx:39-46`) |
| `(a.item as { sortOrder?: number })` (`blockTree.ts:50`) | the generic erased the field the sort needs, so a cast sneaks it back — the generic's constraint should have included it |
| `DatabaseEntry.propertyValues: Record<string, unknown>` (`types.ts:77`) | values keyed by mutable *name*, untyped against `DatabaseProperty.type` |
| `RichTextSpan` (`types.ts:42-50`) | defined, never referenced by `content` — rich text is aspirational typing |
| `nodes.get(getId(item))!` (`blockTree.ts:41`) | justified `!` (map was just populated) — but two lines later `nodes.get(parentId)?.` silently eats orphans; the pair shows `!` vs `?.` as *decisions*, not reflexes |

## Data modeling audit

Implied schema (entities in `src/domain/types.ts`; no real DB):

```
workspaces(id PK, name, slug, icon)
pages(id PK, workspace_id FK→workspaces, parent_page_id FK→pages NULL, title, icon NULL,
      cover_image_url NULL, created_by, last_edited_by, last_edited_at, is_template bool,
      archived_at NULL, sort_order float)
blocks(id PK, page_id FK→pages, parent_block_id FK→blocks NULL, type, content jsonb, sort_order float)
databases(id PK, page_id FK→pages, properties jsonb)
database_entries(id PK, database_id FK→databases, page_id FK→pages, property_values jsonb)
permissions(id PK, page_id FK→pages, grantee_type, grantee_id NULL, level)
```

**Choices worth studying**

- **Parent-pointer trees** for both pages and blocks: cheap writes, recursive reads (permission
  walk, descendant collection, cycle check are all O(depth) walks or recursions). The three
  alternatives (adjacency + recursive CTE, materialized path, closure table) each move the cost.
  Blockr's specific pain: nothing can efficiently answer "all descendants" (`pageLifecycle.ts:13-16`
  re-scans everything per level).
- **Blocks have `pageId` AND `parentBlockId`** (`types.ts:54-55`): denormalized page membership —
  one predicate fetches a whole page's blocks (`routes.ts:29`), no tree walk. Right call. The
  unenforced consistency rule it creates: `block.pageId === parent.pageId` — violable via
  `createBlockRoute` today (trace 07) with silent-vanish consequences (trace 06).
- **`propertyValues` keyed by property name** (`types.ts:77` vs `properties[].name` at
  `types.ts:68`): rename a property, orphan every value. Stable property ids are the fix; Notion's
  API does exactly this.
- **`Permission.granteeId: ID | null`** (`types.ts:84`): null iff `granteeType === "public"` — a
  correlation the type can't express. Discriminated union exercise:
  `{ granteeType: "public" } | { granteeType: "user" | "workspace"; granteeId: ID }`.
- **No workspace on blocks/databases/permissions**: tenancy reachable only via page joins; every
  workspace-scoped query pays the join, and cross-workspace bugs (trace 08) are representable.
- **No version/updated metadata on blocks**: no concurrency token, no "edited when" — while pages
  carry `lastEditedAt` that nothing updates.

**Missing constraints and indexes**

- FK integrity everywhere (dangling `parentPageId` currently = everyone locked out, trace 06 (B)).
- `CHECK`/trigger: block's page equals its parent block's page; grantee shape rule above;
  acyclicity (enforceable via closure table, not via plain FK).
- Unique: none needed beyond PKs — but sortOrder collisions argue for `UNIQUE (page_id,
  parent_block_id, sort_order)` + tie-break policy.
- Indexes: `blocks(page_id, parent_block_id, sort_order)` (the page read + sibling scan);
  `pages(workspace_id, parent_page_id)`; `permissions(page_id)`.

**Easy vs painful queries under this model**

- Easy: all blocks of a page; direct children of a node; a page's grants.
- Painful: full subtree (recursive); effective permission (walk per check — imagine the N+1 on a
  sidebar rendering 200 pages with per-page access checks); search with ACL (needs the walk per
  result); "every page shared publicly in this workspace" (permissions has no workspace column).
