# Helpkit Engineering Conventions

These are the rules Helpkit code is supposed to follow. Each one is checked against the code below. Paths are relative to `helpkit/`.

- Every query must be scoped to `orgId`.
- Keep widget APIs separate from agent APIs.
- Sanitize inbound HTML before storing or rendering.
- Use conversation-specific rooms for contacts and org-wide rooms for agents.
- Do not leak internal notes to contacts.
- Model assignment as domain behavior, not UI-only state.

## Where each convention stands in the code

| Convention | Status | Evidence |
| --- | --- | --- |
| Scope by `orgId` | Followed in the routes | `scopeByOrg` and `assertOrgMatch` live in `src/domain/tenancy.ts:1-9`. They are used in `listConversationsRoute` (`src/server/routes.ts:24-28`) and in the widget and note routes (`routes.ts:34, 57`). The inbound-email contact lookup filters on `config.orgId` (`routes.ts:75`). `findOrgByWidgetKey` searches across all orgs on purpose, because the widget key is how the org is identified (`src/domain/widgetAuth.ts:11-13`). |
| Widget APIs separate | **Partly** | Signed contact tokens exist (`widgetAuth.ts:15-37`), but no route uses them. `createWidgetMessageRoute` (`routes.ts:30-52`) trusts the `orgId` argument and the `contactId` in the request body. The agent and widget handlers live in the same file. |
| Sanitize inbound HTML | **Weak** | `sanitizeHtml` (`src/domain/emailParser.ts:33-35`) removes only `<script>` blocks. Event-handler attributes and `javascript:` links pass through, and `inboundEmailRoute` stores the result as the message body (`routes.ts:114`). The Inbox currently renders `message.body` as React text, which escapes it (`src/components/Inbox.tsx:39-43`). Any later switch to raw HTML rendering would become an XSS hole. |
| Rooms | Followed | `agentRoom` is per org, and `widgetRoom` is per conversation (`src/domain/realtime.ts:9-15`). `roomsForEvent` (`realtime.ts:17-25`) sends `typing.changed` only to the widget room, so agents never see that a contact is typing. |
| No internal-note leaks | Followed | `createInternalNoteRoute` stores the note without publishing a realtime event (`routes.ts:54-68`). `exportConversationTranscript` includes notes only when `includeInternalNotes` is true (`src/domain/transcript.ts:10-12`). |
| Assignment in the domain | Domain exists, UI bypasses it | `assignRoundRobin` (`src/domain/routing.ts:3-25`) only picks online agents. The Inbox's assign dropdown calls `onAssign`, and the page implements that as `alert(...)` (`src/app/page.tsx:33`). No route performs an assignment. |

## Exercises

No install is needed. Modules that have only `import type` (or `node:` built-in) imports load in Node 22.6+ with `--experimental-strip-types`. That includes `emailParser.ts`, `realtime.ts`, `routing.ts`, `transcript.ts`, `sla.ts`, `widgetAuth.ts`, `tenancy.ts`, and `data/seed.ts`. `rateLimiter.ts` does not load this way, because it uses constructor parameter properties, which type stripping cannot handle. Run the commands from `helpkit/`.

1. **Replace the script-only sanitizer.**
   Goal: switch to an allowlist sanitizer that keeps known-safe tags and drops every `on*` attribute and every `javascript:` URL. Alternatively, store only `parsed.text` and drop the HTML.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {normalizeInboundEmail}=await import('./src/domain/emailParser.ts');console.log(normalizeInboundEmail({html:'<img src=x onerror=alert(1)><a href=\"javascript:alert(2)\">x</a><script>bad()</script>'}).html)"` prints `<img src=x onerror=alert(1)><a href="javascript:alert(2)">x</a>` today. After your fix, the output contains neither `onerror` nor `javascript:`.

2. **Authenticate the widget route.**
   Goal: make `createWidgetMessageRoute` take a contact token, call `verifyContactToken`, and use the `orgId` and `contactId` from the verified payload instead of the request body.
   **Check:** `grep -n "verifyContactToken" src/server/routes.ts` prints nothing today. After your change it prints the call, and `contactId` is gone from `widgetMessageSchema`.

3. **Decide who sees typing.**
   Goal: when an agent types, only the contact's room should get the event. When the contact types, only the agent room should get it. Change `roomsForEvent` to route on who is typing, which needs an actor-type field on the event.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {roomsForEvent}=await import('./src/domain/realtime.ts');console.log(roomsForEvent({type:'typing.changed',orgId:'o',conversationId:'c',actorId:'a',typing:true}))"` prints `[ 'conversation:c:contact' ]` for every actor today.

4. **Prove notes stay internal.**
   Goal: read `transcript.ts`, then confirm that a contact-facing export leaves out notes.
   **Check:** `node --experimental-strip-types --no-warnings --input-type=module -e "const {exportConversationTranscript}=await import('./src/domain/transcript.ts');const {contact,conversation,messages}=await import('./src/data/seed.ts');console.log(exportConversationTranscript({conversation,contact,messages,notes:[{id:'n',conversationId:conversation.id,authorId:'a',body:'SECRET',createdAt:'t'}],includeInternalNotes:false}).includes('SECRET'))"` prints `false`.

5. **Move assignment out of `alert`.**
   Goal: add an `assignConversationRoute` that checks org scope and that the agent belongs to the org, writes `assignedAgentId`, and publishes `conversation.updated`. Then point `onAssign` in `page.tsx` at the new route.
   **Check:** `grep -n "onAssign" src/app/page.tsx` no longer shows `alert`, and `grep -n "conversation.updated" src/server/routes.ts` finds the publish.
