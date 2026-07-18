# Blockr Engineering Conventions

- Use adjacency lists for pages and blocks in the learning version.
- Keep rich text content as JSON at the persistence boundary.
- Use fractional sort order for sibling blocks and pages.
- Resolve permissions by walking ancestors unless a page has an override.
- Public pages are read-only.
- Never implement a rich text editor from scratch; wrap a proven editor.

