# Helpkit

Helpkit is an Intercom-inspired support product with a multi-tenant inbox, real-time chat, inbound email, assignment routing, contact sidebar, canned responses, and a distributable widget.

## Folder Map

- `src/domain/types.ts` - organizations, agents, contacts, conversations, messages, notes, tags, email config.
- `src/domain/tenancy.ts` - org scoping helpers.
- `src/domain/routing.ts` - assignment and round-robin logic.
- `src/domain/realtime.ts` - event and room model.
- `src/domain/emailParser.ts` - inbound email normalization.
- `src/server/routes.ts` - agent, widget, and inbound email APIs.
- `src/components/Inbox.tsx` - three-pane support inbox.
- `src/widget/widget.ts` - embeddable vanilla JS widget entry.
- `docs/senior-engineer-journal.md` - onboarding notes.

