# Payr Engineering Conventions

- Never store full secret API keys.
- Enforce RBAC in server handlers before UI decisions.
- Use cursor pagination for payment and event lists.
- Store audit events as immutable append-only records.
- Treat live and test mode as isolated data planes.
- Make idempotency explicit on every write that can duplicate money movement.

