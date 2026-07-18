# Flow: API key lifecycle

Entry point:        None — `createApiKey`/`verifyApiKey`/`revokeApiKey` (`src/domain/apiKeys.ts:9-45`) have no route callers; the RBAC permissions `api_keys.create`/`api_keys.revoke` (`src/domain/rbac.ts:9-10`) exist for routes that were never written.
Auth/middleware:    n/a (would be `requirePermission(member, "api_keys.create")`).
Validation:         None needed on create (inputs are enums/ids); `verifyApiKey` trusts the caller found the right record.
Business logic:     1. Create: 24 random bytes → base64url secret; prefix `pk|sk` + mode; plaintext returned **once**; record stores `keyHash` (SHA-256) and a display `keyPrefix` containing the first 8 chars of the secret (`apiKeys.ts:15-32`).
                    2. Verify: not revoked AND `sha256(plaintext) === keyHash` (`apiKeys.ts:39-41`).
                    3. Revoke: pure copy with `revokedAt` set (`apiKeys.ts:43-45`).
                    Invariants: plaintext never persisted — holds; revoked keys never verify — holds (`apiKeys.test.ts:13-18` pins it).
DB queries:         Would be: `INSERT INTO api_keys (id, org_id, key_prefix, key_hash, ...) VALUES (...);` and lookup at verify time: `SELECT * FROM api_keys WHERE key_hash = $1 AND revoked_at IS NULL;` — note verification needs an index on `key_hash`, which is why hashing (deterministic) rather than salted-bcrypt (non-deterministic) is the industry pattern for high-entropy API keys.
Side effects:       None. Missing per the type model: no `api_key.created`/`api_key.revoked` events pushed (`types.ts:74` declares both), `lastUsedAt` (`types.ts:31`) is never updated by anything.
Response:           `CreatedApiKey` — the one shape that carries the plaintext (`apiKeys.ts:4-7`). Good: the type makes "show it once" explicit.
Failure modes:      - `verifyApiKey` compares hashes with `===` (`apiKeys.ts:40`) — not timing-safe, in the same repo where `webhooks.ts:24` carefully uses `timingSafeEqual`. For SHA-256 of high-entropy input the practical risk is negligible; the inconsistency is the finding.
                    - Unsalted SHA-256 is fine *only because* the secret has 192 bits of entropy; the same pattern copied to user passwords would be a serious flaw. Know why the entropy argument works.
                    - `keyPrefix` leaks the first 8 chars of the secret (`apiKeys.ts:24`) — standard practice (Stripe shows prefixes) but it does cut the effective entropy; count what remains.
Why it's built this way: This is the Stripe key model faithfully: prefix for display/routing, hash for verification, one-time plaintext. The cleanest module in payr.
Focus-area notes:   - **Testing**: `apiKeys.test.ts:9` asserts `keyHash` does not *contain* the plaintext — a weak assertion (a reversible encoding would pass). What's the stronger property? (Fixed-length hex, or verify-only-through-hash.)
    - **System design**: how would a request authenticate with a key? Sketch: parse prefix → look up by `hashApiKey(presented)` → check mode matches route mode → bump `lastUsedAt`. Which of those steps does this repo have types for but no code?
