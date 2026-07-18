# Blockr Senior Engineer Journal

## Day 1: Everything Is A Tree

Blockr has two important trees:

- pages nested under pages
- blocks nested under blocks

We use adjacency lists because they are easy to understand: each row stores `parentPageId` or `parentBlockId`. Recursive queries can fetch descendants when needed.

The tradeoff is that deep trees require careful querying and caching. That is a good tradeoff for a junior learning project.

## Day 2: Blocks Are Typed Content

A block has a `type` and JSON `content`. That means the database does not need a different table for every block kind.

Example:

```ts
{
  type: "todo",
  content: { richText: [{ text: "Ship docs", bold: false }], checked: false }
}
```

The UI can switch on block type and render the right editing surface.

## Day 3: Permissions Inherit Downward

Permissions are deceptively hard. A child page should inherit from its parent unless it has an explicit override.

The helper in `src/domain/permissions.ts` walks from the current page toward the root and returns the strongest applicable permission it finds. In production, I would cache this because the check runs often.

## Day 4: Databases Are Pages With Extra Shape

Notion's mental model is powerful: a database is also a page. Blockr models this with a `Database` record that points to a `pageId`.

Entries are pages too, with `DatabaseEntry.propertyValues` holding row data. This lets an entry have its own body content, comments, and permissions later.

## Day 5: The Editor Is A Wrapper

We do not build rich text editing from scratch. We wrap Tiptap/ProseMirror and decide how serialized documents become Blockr content JSON.

The junior lesson is that "core product feature" does not always mean "custom implementation." Sometimes the senior move is choosing the right hard dependency and focusing your effort on product-specific behavior.

## Code Review Checklist

- Does block movement update only the moved block's parent and sort order?
- Do permission checks consider ancestors?
- Is public sharing read-only?
- Are database filters applied against typed property values?
- Can page moves create cycles? Reject them.

## Enterprise Readiness Addendum

The second pass adds:

- `searchIndex.ts` for page/block indexing and ranked snippets.
- `pageLifecycle.ts` for archive and restore workflows.
- `templates.ts` for safe template instantiation with fresh page and block ids.

These features matter because document apps accumulate content fast. Search, archival behavior, and duplication must be predictable or users stop trusting the workspace.

The tests cover recursive trees, cycle prevention, inherited permissions, database grouping, search indexing, and archival propagation.
