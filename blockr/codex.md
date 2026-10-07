# Blockr Engineering Conventions

These are the rules Blockr code is supposed to follow. Each one is checked against the code below, so you can see which rules the code actually follows and which ones it only aims for. Paths are relative to `blockr/`.

- Use adjacency lists for pages and blocks in the learning version.
- Keep rich text content as JSON at the persistence boundary.
- Use fractional sort order for sibling blocks and pages.
- Resolve permissions by walking ancestors unless a page has an override.
- Public pages are read-only.
- Never implement a rich text editor from scratch; wrap a proven editor.

## Where each convention stands in the code

| Convention | Status | Evidence |
| --- | --- | --- |
| Adjacency lists | Followed | `Page.parentPageId` (`src/domain/types.ts:13`) and `Block.parentBlockId` (`types.ts:55`). One generic `buildTree` (`src/domain/blockTree.ts:32-55`) builds both trees. |
| Rich text as JSON | Partly followed | `Block.content` is `Record<string, unknown>` (`types.ts:57`). `RichTextSpan` (`types.ts:42-50`) is declared, but the only code that reads spans is search (`src/domain/searchIndex.ts:54-56`). There is no persistence layer: `drizzle-orm` is listed in `package.json` but nothing imports it. |
| Fractional sort order | Followed for blocks, missing elsewhere | `midpoint` (`blockTree.ts:16-21`) is used by `createBlockRoute` (`src/server/routes.ts:35-45`). However, `routes.ts:35` filters siblings in array order and never sorts them by `sortOrder` before indexing. `movePageRoute` (`routes.ts:51-56`) leaves `sortOrder` unchanged. The UI's `onSlashCommand` ignores `afterBlockId` and appends with `current.length * 1000 + 1000` (`src/app/page.tsx:26-29`). |
| Ancestor-walk permissions | Followed | `resolvePermission` (`src/domain/permissions.ts:29-44`) walks `parentPageId` until it finds a grant. The nearest grant acts as the override. It uses `.find`, so when one page has several grants, the first matching grant wins, even if a later one has a higher level. |
| Public pages read-only | **Not enforced** | A `granteeType: "public"` grant matches every user (`permissions.ts:39`), and the code returns its `level` as stored. A public `can_edit` grant therefore lets anyone edit. |
| Wrap a proven editor | Not done yet | `@tiptap/react` is listed in `package.json` but never imported. `PageEditor.tsx` renders plain `<input>` elements (`src/components/PageEditor.tsx:14-18, 37-46`). |

Related lifecycle code: `archivePageTree` archives a page and all its descendants (`src/domain/pageLifecycle.ts:3-7`). `restorePageOnly` restores only one page (`pageLifecycle.ts:9-11`), so a restored child can sit under a parent that is still archived.

## Exercises

These exercises don't need `npm install`. A domain module that has only `import type` lines (`blockTree.ts`, `permissions.ts`, `pageLifecycle.ts`, `templates.ts`, `searchIndex.ts`, `databaseView.ts`, `data/seed.ts`) loads directly in Node 22.6+ with `--experimental-strip-types`. `routes.ts` and the tests have extensionless value imports and need a bundler or vitest. Run the commands from `blockr/`.

1. **Make public grants read-only.**
   Goal: in `resolvePermission` or `canAccessPage`, cap any `public` grant at `can_view`.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {canAccessPage}=await import('./src/domain/permissions.ts');const {pages}=await import('./src/data/seed.ts');console.log(canAccessPage({pages,permissions:[{id:'p',pageId:'pg_home',granteeType:'public',granteeId:null,level:'can_edit'}],pageId:'pg_roadmap',userId:'stranger',workspaceId:'other',required:'can_edit'}))"` prints `true` today. After your fix, it prints `false`.

2. **Choose the strongest grant on a page.**
   Goal: when several grants match on the same page, return the highest-ranked one instead of the first one found.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {resolvePermission}=await import('./src/domain/permissions.ts');const {pages}=await import('./src/data/seed.ts');console.log(resolvePermission({pages,permissions:[{id:'pv',pageId:'pg_home',granteeType:'public',granteeId:null,level:'can_view'},{id:'u',pageId:'pg_home',granteeType:'user',granteeId:'usr_9',level:'full_access'}],pageId:'pg_home',userId:'usr_9',workspaceId:'x'}).id)"` prints `pv` today. After your fix, it prints `u`.

3. **Find where fractional ordering runs out of precision.**
   Goal: count how many times you can insert between the same two neighbours before `midpoint` stops producing a new value. Then write down a rebalancing rule, such as renumbering siblings to 1000, 2000, and so on.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {midpoint}=await import('./src/domain/blockTree.ts');let b=2000,n=0;while(midpoint(1000,b)!==1000&&midpoint(1000,b)!==b){b=midpoint(1000,b);n++}console.log(n)"` prints `53`. Your rule should trigger before that point.

4. **Sort siblings before computing a midpoint.**
   Goal: in `createBlockRoute`, sort `siblings` by `sortOrder` before looking up `afterIndex` (`routes.ts:35-38`).
   **Check:** `grep -n "sort" src/server/routes.ts` shows a sort on `siblings` between line 35 and the `afterIndex` lookup. Explain on paper what happens today when `store.blocks` stores a page's blocks out of order.

5. **Decide what restore means.**
   Goal: choose whether restoring a child also restores its archived ancestors, or whether the restore should be refused. Then implement that choice in `pageLifecycle.ts`.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {archivePageTree,restorePageOnly}=await import('./src/domain/pageLifecycle.ts');const {pages}=await import('./src/data/seed.ts');console.log(restorePageOnly(archivePageTree(pages,'pg_home','t'),'pg_roadmap').map(p=>p.id+':'+p.archivedAt))"` prints `[ 'pg_home:t', 'pg_roadmap:null' ]` today. After your change, the result must not show a live child under an archived parent.

6. **Trace the editor gap.**
   Goal: list what has to change so that `PageEditor` wraps TipTap and stores `RichTextSpan[]` in `content.richText`, which is the shape that `searchIndex.ts:54-56` already reads.
   **Check:** `grep -rn "@tiptap" src` prints nothing today. Your list should name `PageEditor.tsx`, `BlockRenderer`, and the `onUpdateBlock` payload in `page.tsx`.
