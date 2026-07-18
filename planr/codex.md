# Planr Engineering Conventions

- Use TypeScript strict mode.
- Treat `workspaceId` as mandatory on every server-side read and write.
- Keep board and list views powered by the same filter engine.
- Model user-visible changes as append-only `IssueHistory` records.
- Prefer optimistic updates with explicit rollback functions.
- Do not hide authorization inside UI components; enforce it in server handlers.

