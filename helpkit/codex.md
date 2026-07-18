# Helpkit Engineering Conventions

- Every query must be scoped to `orgId`.
- Keep widget APIs separate from agent APIs.
- Sanitize inbound HTML before storing or rendering.
- Use conversation-specific rooms for contacts and org-wide rooms for agents.
- Do not leak internal notes to contacts.
- Model assignment as domain behavior, not UI-only state.

