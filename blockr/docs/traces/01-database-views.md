# Flow: Database views (filter + board grouping)

Entry point:        None — `filterEntries` and `groupEntriesForBoard` (`src/domain/databaseView.ts:9-28`) have no route; consumed only by tests.
Auth/middleware:    None. Note `Database` has no `workspaceId` (`src/domain/types.ts:61-65`) — scoping would have to go entry → database → page → workspace.
Validation:         `groupEntriesForBoard` validates the property exists and is a select (`databaseView.ts:21-22`) — one of the few explicit domain validations in this repo. `filterEntries` validates nothing: filters naming unknown properties compare `undefined` and silently match/not-match.
Business logic:     1. Filter: every filter must pass (implicit AND, `databaseView.ts:11`); `is`/`is_not` use `===`/`!==` on `unknown`, `contains` stringifies both sides and lowercases (`databaseView.ts:13-15`).
                    2. Board grouping: one group per select option, entries matched by strict equality (`databaseView.ts:24-27`).
                    Invariant that should hold: every entry appears in exactly one group. **Doesn't**: an entry whose value is missing or not in `options` appears in *no* group — silently invisible on the board (Notion renders a "No Status" column for exactly this reason).
DB queries:         Entries would live as rows with a jsonb `property_values`; the filter is
                    `SELECT * FROM database_entries WHERE database_id = $1 AND property_values->>'Status' = 'Doing';`
                    and grouping is a client-side partition (or `GROUP BY property_values->>'Status'`).
Side effects:       None; pure.
Response:           Filtered entries / `{ option, entries }[]`.
Failure modes:      - `is` with `value: 5` against a stored `"5"` → false: `===` on `unknown` makes type mismatches silent filter misses. The property *type* metadata (`DatabaseProperty.type`, `types.ts:69`) exists and is never consulted during filtering — a number property could be compared numerically, dates chronologically; instead everything is identity-or-substring.
                    - Renaming a property in `Database.properties` orphans every value: `propertyValues` is keyed by property **name** (`types.ts:77`), not a stable id. This is the flow's data-modeling lesson — see the audit in `docs/reference.md`.
Why it's built this way: Filter-as-data (`DatabaseFilter`) mirrors planr's filter engine at smaller scale. Keying values by name keeps the demo readable; real systems (Notion's API included) key by property id precisely because names are mutable.
Focus-area notes:   - **Data modeling**: the name-vs-id key choice is the exercise. Write the migration story for "rename Status to State" under both designs.
    - **Business logic**: enumerate where an entry can silently disappear (no matching option; type-mismatched filter). Silence is the defect pattern of this module.
    - **Testing**: both tests (`databaseView.test.ts`) assert happy-path membership. Neither pins the missing-value behavior — so today it's not even a *decision*, just an accident.
