# Bookr Engineering Conventions

- Store timestamps in UTC.
- Keep display timezone separate from persistence timezone.
- Re-run availability inside booking creation.
- Treat external calendar APIs as gateways behind interfaces.
- Use idempotent email and webhook jobs.
- Add tests for DST and double-booking before changing the availability engine.

