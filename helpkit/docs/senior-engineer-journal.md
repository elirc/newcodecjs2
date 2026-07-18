# Helpkit Senior Engineer Journal

## Day 1: Multi-Tenancy Is The First Feature

Helpkit stores data for many organizations. That means every query must include `orgId`. Miss it once and one customer can see another customer's conversations.

The helper in `src/domain/tenancy.ts` keeps the habit visible:

```ts
scopeByOrg(conversations, orgId)
```

In production, I would add database row-level security as a second layer.

## Day 2: The Inbox Is Three Products In One

The agent inbox has:

- a filtered conversation queue
- a message thread
- a contact intelligence panel

Those panes are connected, but each has a separate responsibility. The conversation list is optimized for triage. The thread is optimized for replying. The sidebar is optimized for context.

## Day 3: Widget API And Agent API Are Different Trust Zones

The widget is embedded on a customer's site. It uses a public widget key and a contact token. It must only read and write that contact's conversation.

Agents use authenticated org-scoped APIs. Mixing these two trust zones is a common support-product security bug.

## Day 4: Email Is Messy

Inbound email is not just text. It can include HTML, attachments, quoted replies, forwarded content, encoding issues, and thread headers.

The learning parser normalizes the shape into:

```ts
{ fromEmail, subject, html, text, attachments }
```

The production version should sanitize HTML and strip quoted replies before storing messages.

## Day 5: Assignment Is Domain Logic

Round-robin assignment belongs in `src/domain/routing.ts`, not in a button handler. That way a chat message, inbound email, or manual reassignment can all use the same rules.

## Code Review Checklist

- Does every server read/write include `orgId`?
- Can widget callers access only their own conversation?
- Are internal notes excluded from widget responses?
- Are inbound HTML bodies sanitized?
- Does round-robin update the team index after assignment?
- Are WebSocket rooms scoped correctly?

## Enterprise Readiness Addendum

The second pass adds:

- `widgetAuth.ts` for widget key lookup and signed contact tokens.
- `rateLimiter.ts` for fixed-window abuse prevention on public endpoints.
- `sla.ts` for first-response and resolution breach calculations.
- `transcript.ts` for support export workflows with internal-note controls.

Support products sit at an awkward trust boundary: a public widget talks to the same product as authenticated agents. The code now makes that boundary visible and testable.

The tests cover assignment, snooze resurfacing, real-time rooms, email sanitization, widget token signing, rate limiting, SLA breach detection, and transcript privacy.
